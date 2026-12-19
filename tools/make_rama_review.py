"""Create the Rama benchmark from MPFB 2.0.18 and its CC0 system assets.

Set MPFB_SOURCE to the add-on repository's src directory, MPFB_WORK to a writable
scratch directory, and MH_ASSETS to the unpacked system asset directory.
"""
from math import cos, pi, sin, tau
from pathlib import Path
import os
import sys
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.environ["MPFB_SOURCE"])
work = Path(os.environ["MPFB_WORK"])
work.mkdir(parents=True, exist_ok=True)
bpy.utils.extension_path_user = lambda *args, **kwargs: str(work)
bpy.ops.preferences.addon_enable(module="mpfb")
from mpfb.services.humanservice import HumanService
from mpfb.entities.objectproperties import HumanObjectProperties
from mpfb.services.targetservice import TargetService

assets = Path(os.environ["MH_ASSETS"])
output = Path(__file__).resolve().parents[1] / "public" / "models"
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
body = HumanService.create_human()
for name, value in dict(gender=1., asian=.70, caucasian=.28, african=.02,
                        age=.46, muscle=.71, weight=.47, height=.58).items():
    HumanObjectProperties.set_value(name, value, entity_reference=body)
TargetService.reapply_macro_details(body)
rig = HumanService.add_builtin_rig(body, "game_engine")
body.name = "Rama anatomical skin"
rig.name = "Rama character rig"
bpy.context.view_layer.update()


def find(pattern):
    return next(iter(sorted(assets.rglob(pattern))), None)


def resource(pattern, label, kind):
    path = find(pattern)
    if path:
        item = HumanService.add_mhclo_asset(str(path), body, asset_type=kind, subdiv_levels=0)
        item.name = label
        return item
    return None


def material(name, color, rough=.65, metal=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    return result


def attach_texture(mat, path, slot, color=True):
    if not path:
        return
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(path), check_existing=True)
    if not color:
        node.image.colorspace_settings.name = "Non-Color"
    shader = mat.node_tree.nodes.get("Principled BSDF")
    if slot == "Normal":
        normal = mat.node_tree.nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = .22
        mat.node_tree.links.new(node.outputs["Color"], normal.inputs["Color"])
        mat.node_tree.links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    else:
        mat.node_tree.links.new(node.outputs["Color"], shader.inputs[slot])


skin = material("Rama warm brown skin", (.31, .139, .083), .63)
attach_texture(skin, work / "rama-skin.jpg" if (work / "rama-skin.jpg").exists() else None, "Base Color")
attach_texture(skin, work / "micro-normal.png" if (work / "micro-normal.png").exists() else None, "Normal", False)
attach_texture(skin, work / "skin-roughness.png" if (work / "skin-roughness.png").exists() else None, "Roughness", False)
body.data.materials.clear()
body.data.materials.append(skin)
for polygon in body.data.polygons:
    polygon.use_smooth = True
eyes = resource("high-poly.mhclo", "Eyes", "Eyes")
if eyes:
    brown = find("brown_eye.png")
    if brown:
        eye_mat = material("Brown irises", (.41, .31, .25), .33)
        attach_texture(eye_mat, brown, "Base Color")
        eyes.data.materials.clear()
        eyes.data.materials.append(eye_mat)
brows = resource("eyebrow001.mhclo", "Brows", "Eyebrows")
resource("eyelashes01.mhclo", "Lashes", "Eyelashes")
hair = resource("long01.mhclo", "Rama swept hair", "Hair")
if not hair:
    hair = resource("ponytail01.mhclo", "Rama tied hair", "Hair")
hair_color = material("Rama dark hair", (.024, .014, .012), .74)
if hair:
    for polygon in hair.data.polygons:
        polygon.use_smooth = True

gold = material("Hammered bronze gold", (.68, .395, .119), .37, .74)
bright = material("Polished golden edges", (.86, .58, .24), .26, .74)
garnet = material("Carnelian", (.46, .038, .027), .32, .26)
teal = material("Peacock silk weave", (.026, .107, .108), .61, .11)
ochre = material("Saffron silk weave", (.57, .32, .098), .59, .09)
wood = material("Kodanda lacquered hardwood", (.115, .042, .025), .47)
cord = material("Bow and sandal cord", (.12, .074, .047), .83)
ivory = material("Pale bowstring", (.71, .58, .36), .65)
tilaka = material("Forehead markings", (.94, .75, .59), .83)
for item in (teal, ochre, wood):
    attach_texture(item, work / "micro-normal.png" if (work / "micro-normal.png").exists() else None, "Normal", False)

parts = []


def skin_part(obj, weight):
    by_bone = {}
    for vertex in obj.data.vertices:
        names = weight(vertex.co) if callable(weight) else {weight: 1.0}
        for bone, value in names.items():
            if value > 0.0001:
                by_bone.setdefault(bone, {}).setdefault(round(value, 4), []).append(vertex.index)
    for name, values in by_bone.items():
        group = obj.vertex_groups.new(name=name)
        for value, indices in values.items():
            group.add(indices, value, "REPLACE")
    modifier = obj.modifiers.new("Character skin", "ARMATURE")
    modifier.object = rig
    obj.parent = rig
    parts.append(obj)


def surface(name, rows, mat, weight, wrap=False):
    width = len(rows[0])
    vertices = [vertex for row in rows for vertex in row]
    faces = [(j*width+i, j*width+(i+1)%width, (j+1)*width+(i+1)%width, (j+1)*width+i)
             for j in range(len(rows)-1) for i in range(width if wrap else width-1)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name="Material UV")
    for poly in mesh.polygons:
        poly.use_smooth = True
        for index in poly.loop_indices:
            row, col = divmod(mesh.loops[index].vertex_index, width)
            uv.data[index].uv = (col/(width-1), row/(len(rows)-1))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    skin_part(obj, weight)
    return obj


def tube(name, points, radii, mat, bone, sides=9):
    rows = []
    for i, point in enumerate(points):
        direction = (Vector(points[min(i+1, len(points)-1)]) - Vector(points[max(0, i-1)])).normalized()
        tangent = direction.cross(Vector((0, 1, 0)))
        if tangent.length < .001:
            tangent = direction.cross(Vector((1, 0, 0)))
        tangent.normalize()
        bitangent = direction.cross(tangent).normalized()
        rows.append([Vector(point) + radii[i] * (cos(tau*j/sides)*tangent + sin(tau*j/sides)*bitangent)
                     for j in range(sides)])
    return surface(name, rows, mat, bone, True)


def ring(name, center, radii, mat, bone, thickness=.005):
    points = [(center[0]+radii[0]*cos(tau*j/36), center[1]+radii[1]*sin(tau*j/36),
               center[2]+radii[2]*sin(tau*j/36)) for j in range(37)]
    return tube(name, points, [thickness]*len(points), mat, bone)


def jewel(name, center, size, mat, bone):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=center)
    obj = bpy.context.object
    obj.name = name
    for vertex in obj.data.vertices:
        vertex.co = Vector(tuple(vertex.co[i] * size[i] + center[i] for i in range(3)))
    obj.location = (0, 0, 0)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    skin_part(obj, bone)


def waist(z, rx, ry, fold):
    return [((rx+fold*sin(9*tau*i/56))*cos(tau*i/56),
             .016+(ry+fold*sin(9*tau*i/56))*sin(tau*i/56), z) for i in range(56)]


surface("Folded waistcloth", [waist(*row) for row in [(.839,.193,.139,.013),(.89,.186,.133,.01),
        (.938,.164,.122,.009),(.982,.153,.105,.005)]], teal, "pelvis", True)
for z in (.922, .932, .963):
    ring("Engraved waist trim", (0, .016, z), (.173, .127, 0), bright, "pelvis", .006)
jewel("Waist clasp", (0, -.122, .944), (.057,.02,.033), gold, "pelvis")
jewel("Waist stone", (0, -.144,.947), (.023,.011,.02), garnet, "pelvis")

for side, suffix in ((1,"l"),(-1,"r")):
    def leg_weight(vertex):
        shin = max(0, min(1, (.502-vertex.z)/.13))
        waist_weight = max(0, min(1, (vertex.z-.82)/.12))
        return {"pelvis": waist_weight, "thigh_"+suffix: (1-waist_weight)*(1-shin), "calf_"+suffix: shin}

    def dhoti_row(z, rx, ry, pleat=.012):
        x = side*(.108 + (.91-z)*.103)
        return [(x+(rx+pleat*sin(8*tau*i/56+z*15))*cos(tau*i/56),
                 -.013+(ry+pleat*cos(8*tau*i/56+z*11))*sin(tau*i/56),
                 z+.007*sin(5*tau*i/56)) for i in range(56)]

    coords = [(.275,.081,.078),(.31,.09,.082),(.37,.088,.085),(.435,.094,.094),(.51,.114,.10),(.6,.118,.116),
              (.69,.135,.138),(.76,.139,.142),(.835,.139,.135),(.903,.114,.123),(.952,.093,.103)]
    surface("Pleated dhoti "+suffix, [dhoti_row(*row) for row in coords], ochre, leg_weight, True)
    for lower in (.286, .307):
        surface("Dhoti border", [dhoti_row(lower,.087,.084), dhoti_row(lower+.011,.091,.087)], gold, leg_weight, True)

    wrist = rig.data.bones["hand_"+suffix].head_local
    elbow = rig.data.bones["lowerarm_"+suffix].head_local
    axis = (wrist-elbow).normalized()
    across = axis.cross(Vector((0,0,1))).normalized()
    normal = axis.cross(across).normalized()
    for offset, radius, thickness in ((.025,.037,.006),(.050,.043,.010),(.078,.047,.005)):
        center = wrist - axis*offset
        points = [center+radius*(cos(tau*i/32)*across+sin(tau*i/32)*normal) for i in range(33)]
        tube("Worked wrist jewellery",points,[thickness]*33,gold,"lowerarm_"+suffix)
    for z in (.089,.12):
        ring("Anklet", (side*.187,-.026,z), (.061,.057,.006), gold, "calf_"+suffix,.006)
    ring("Sandal binding", (side*.191,-.104,.032),(.061,.013,.032),cord,"foot_"+suffix,.006)

# Pleated drape crosses the chest, then falls along the back.
def drape_weight(vertex):
    if vertex.z > 1.32:
        return {"spine_03": .78, "clavicle_l": .22}
    if vertex.z > 1.14:
        return {"spine_03": .7, "spine_02": .3}
    return {"spine_02": .38, "pelvis": .62}

route = [(-.142,-.086,.958),(-.105,-.107,1.016),(-.074,-.119,1.101),(-.030,-.134,1.19),
         (.035,-.143,1.271),(.11,-.113,1.336),(.155,-.064,1.39),(.158,.006,1.426),
         (.145,.063,1.402),(.115,.094,1.326),(.093,.115,1.198),(.067,.127,1.077),(.048,.142,.924)]
drape = [[(x+(j/12-.5)*.111, y+.009*sin(j*2.3+i*.38), z-(j/12-.5)*.04) for j in range(13)]
          for i,(x,y,z) in enumerate(route)]
surface("Pleated uttariya", drape, teal, drape_weight)
for first, last in ((0,1),(11,12)):
    surface("Drape gold selvage", [[row[first],row[last]] for row in drape], bright, drape_weight)
for t in (.96, 1.0):
    pts = [(t*.091*cos(tau*j/64), -.019+t*.095*sin(tau*j/64), 1.428 + .063*sin(tau*j/64))
           for j in range(65)]
    tube("Collar necklace", pts, [.006]*65, gold, "neck_01")
jewel("Necklace pendant", (0,-.124,1.357),(.026,.014,.027), gold, "spine_03")
for side in (-1, 1):
    ring("Earring", (side*.080,-.033,1.552), (.013,.010,.020),bright,"head",.005)

if not hair:
    # A layered swept cap preserves the facial silhouette while the final groom is evaluated.
    rows = []
    for k in range(20):
        u = (k+.5)/19.5
        row = []
        for i in range(72):
            a = tau*i/72
            bottom = 1.566 + .075*max(0,-sin(a))
            radius = sin(u*pi*.5)
            row.append((.086*radius*cos(a), -.039+.111*radius*sin(a),
                        1.711-u*u*(1.711-bottom)+.002*sin(i*2+k*.28)))
        rows.append(row)
    surface("Swept scalp layers",rows,hair_color,"head",True)
    jewel("Tied crown knot", (0,.034,1.718),(.05,.056,.062),hair_color,"head")
    ring("Hair cord",(0,.035,1.692),(.048,.05,0),gold,"head",.004)

# Project the tilaka to the anatomical forehead.
def forehead(x,z):
    hit, location, _, _ = body.ray_cast(Vector((x,-.35,z)),Vector((0,1,0)))
    return (x, location.y-.0018 if hit else -.133, z)

for side in (-1,1):
    mark = [forehead(side*x,z) for x,z in ((.006,1.622),(.010,1.637),(.011,1.657))]
    tube("Urdhva pundra",mark,[.0018,.002,.0014],tilaka,"head",6)
mark = [forehead(0,z) for z in (1.623,1.635,1.646)]
tube("Tilaka center",mark,[.0014,.0017,.0010],garnet,"head",6)

if eyes:
    bpy.context.view_layer.update()
    eye_map = [eyes.matrix_world @ v.co for v in eyes.data.vertices]
    iris = material("Dark-brown iris", (.084, .035, .017), .34)
    pupil = material("Eye pupil", (.008, .005, .004), .29)
    for side in (-1, 1):
        points = [v for v in eye_map if v.x * side > 0]
        if not points:
            continue
        x = (min(v.x for v in points) + max(v.x for v in points)) / 2
        z = (min(v.z for v in points) + max(v.z for v in points)) / 2
        y = min(v.y for v in points)
        jewel("Iris", (x, y-.0008, z), (.0048,.0014,.0048), iris, "head")
        jewel("Pupil", (x, y-.0021, z), (.0020,.0008,.0020), pupil, "head")
        if not brows:
            samples = [forehead(x + side*dx, z+dz) for dx,dz in ((-.016,.010),(-.010,.015),(0,.017),(.010,.014),(.017,.011))]
            tube("Swept brow", samples, [.0014,.0024,.0027,.0019,.0007], hair_color, "head", 7)

# Kodanda is skinned rigidly to the left hand.
grip = rig.data.bones["hand_l"].tail_local.copy()
grip += Vector((.005,-.026,-.007))
px, py, pz = grip
points = [(px+.039*z, py-.047+.145*(z*z)-.11*cos(z*pi*.5), pz+.705*z)
          for z in ((i-24)/24 for i in range(49))]
radii = [.006+.017*sin(pi*i/48)**.64 for i in range(49)]
tube("Kodanda hardwood core",points,radii,wood,"hand_l",14)
tube("Kodanda engraved front spine",[(x,y-.015,z) for x,y,z in points],
     [max(.0015,r*.19) for r in radii],bright,"hand_l",8)
for index in (2,4,7,9,19,21,23,25,27,29,39,41,44,46):
    x,y,z = points[index]
    ring("Kodanda inlay", (x,y,z),(radii[index],radii[index],.001),gold,"hand_l",.0024)
tube("Bowstring",[points[0],points[-1]],[.002,.002],ivory,"hand_l",6)
tube("Leather grip",points[20:29],[.025]*9,cord,"hand_l")

# Combine small authoring pieces by material. Vertex groups retain deform weights.
by_material = {}
for part in parts:
    by_material.setdefault(part.data.materials[0], []).append(part)
for mat, group in by_material.items():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in group:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    if len(group) > 1:
        bpy.ops.object.join()
    group[0].name = mat.name

moving = ["pelvis","spine_03","head"] + [
    limb+"_"+side for side in ("l","r") for limb in ("upperarm","lowerarm","hand","thigh","calf","foot")
]
for name in moving:
    rig.pose.bones[name].rotation_mode = "QUATERNION"


def point(name, vector):
    bpy.context.view_layer.update()
    bone = rig.pose.bones[name]
    origin = bone.head.copy()
    rotation = (bone.tail-bone.head).rotation_difference(Vector(vector))
    bone.matrix = Matrix.Translation(origin) @ rotation.to_matrix().to_4x4() @ Matrix.Translation(-origin) @ bone.matrix


def animate(name, keys):
    scene = bpy.context.scene
    rig.animation_data_create()
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    rig.animation_data.action = action
    for frame, walk, shot in keys:
        scene.frame_set(frame)
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix.Identity(4)
        pelvis = rig.pose.bones["pelvis"]
        pelvis.location.z = .009*sin(frame*.13)
        rig.pose.bones["spine_03"].rotation_quaternion = (cos(walk*.06), 0, sin(walk*.06), 0)
        rig.pose.bones["head"].rotation_quaternion = (cos(shot*.11), 0, sin(shot*.11), 0)
        point("upperarm_l", (.15+shot*.82, -.26-shot*.44, -.96+shot*.91))
        point("lowerarm_l", (.10+shot*.58, -.98, -.22+shot*.28))
        point("upperarm_r", (-.15-shot*.56, .17-walk*.32, -.96+shot*.68))
        point("lowerarm_r", (.07+shot*.78, -.44-shot*.24, -.88+shot*.86))
        if name == "Walk":
            for side, sign in (("l",1),("r",-1)):
                p = walk*sign
                point("thigh_"+side, (sign*.075,-p*.42,-.90))
                point("calf_"+side, (sign*.07, max(0,-p)*.52, -.95))
                point("foot_"+side, (0,-1,-.22+max(0,-p)*.46))
        for key in moving:
            bone = rig.pose.bones[key]
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=key)
            bone.keyframe_insert(data_path="location", frame=frame, group=key)
    rig.animation_data.action = None
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, int(action.frame_range[0]), action)


animate("Idle",[(1,0,0),(20,.10,.02),(40,0,0),(58,-.10,0),(76,0,0)])
animate("Walk",[(1,0,0),(9,1,0),(17,0,0),(25,-1,0),(33,0,0)])
animate("Attack",[(1,0,0),(12,0,.32),(24,0,1),(33,0,1),(38,0,.7),(53,0,0),(63,0,0)])
bpy.context.scene.render.fps = 30
bpy.context.scene.frame_set(1)
if os.environ.get("RAMA_SAVE_BLEND"):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["RAMA_SAVE_BLEND"])
bpy.ops.export_scene.gltf(filepath=str(output / "rama-review.glb"), export_format="GLB",
                          export_apply=True, export_yup=True, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_def_bones=True, export_all_influences=False)
