"""Build the original Phase 1 development GLBs. Run with blender -b -t 2 -P tools/make_models.py."""
from pathlib import Path
from math import cos, pi, sin
import random
import bpy
from mathutils import Vector

DEST = Path(__file__).resolve().parents[1] / "prototype-assets" / "models"
DEST.mkdir(parents=True, exist_ok=True)


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)


def material(name, color, metallic=0, roughness=.65):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = (*color, 1)
    node.inputs["Metallic"].default_value = metallic
    node.inputs["Roughness"].default_value = roughness
    return mat


def place(obj, name, mat, parent=None, smooth=False):
    obj.name = name
    if parent:
        obj.parent = parent
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def joint(name, location, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    return obj


def oval(name, at, scale, mat, parent=None, segments=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=12, location=at)
    obj = place(bpy.context.object, name, mat, parent, True)
    obj.scale = scale
    return obj


def box(name, at, size, mat, parent=None, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj = place(bpy.context.object, name, mat, parent)
    obj.scale = size
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        modifier = obj.modifiers.new("Cut edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 1
        normal = obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
        normal.keep_sharp = True
    return obj


def tapered(name, a, b, radius_a, radius_b, mat, parent=None, sides=12):
    vector = Vector(b) - Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=radius_a, radius2=radius_b,
                                  depth=vector.length, location=(Vector(a) + Vector(b)) / 2)
    obj = place(bpy.context.object, name, mat, parent, True)
    obj.rotation_euler = vector.to_track_quat("Z", "Y").to_euler()
    return obj


def rings(name, profiles, mat, parent=None, segments=24):
    """Elliptical cross sections provide a continuous silhouette."""
    vertices = []
    for z, cx, cy, rx, ry in profiles:
        vertices.extend((cx + rx * cos(2*pi*i/segments), cy + ry * sin(2*pi*i/segments), z)
                        for i in range(segments))
    faces = [tuple(reversed(range(segments)))]
    for j in range(len(profiles) - 1):
        row = j * segments
        for i in range(segments):
            n = (i + 1) % segments
            faces.append((row+i, row+n, row+n+segments, row+i+segments))
    faces.append(tuple(range(len(vertices)-segments, len(vertices))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return place(obj, name, mat, parent, True)


def line(name, points, radii, mat, parent=None):
    for i in range(len(points) - 1):
        tapered(name, points[i], points[i+1], radii[i], radii[i+1], mat, parent, 10)
        if i:
            oval(name, points[i], (radii[i],)*3, mat, parent, 10)


def merge_meshes():
    by_mat = {}
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            by_mat.setdefault((obj.parent, obj.data.materials[0]), []).append(obj)
    for (_, mat), objects in by_mat.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        # Bake bevels before joining so the receiving mesh has exactly the authored shapes.
        bpy.ops.object.convert(target="MESH")
        bpy.ops.object.join()
        bpy.context.object.name = mat.name


def export(name):
    bpy.ops.export_scene.gltf(filepath=str(DEST / f"{name}.glb"), export_format="GLB",
                              export_apply=True, export_yup=True)


def make_fighter(ravana):
    clear()
    gold = material("Brushed gold", (.62, .34, .095), .65, .38)
    light_gold = material("Polished edging", (.91, .65, .26), .64, .29)
    skin = material("Skin", (.31, .15, .085) if ravana else (.17, .35, .38), 0, .74)
    black = material("Hair and leather", (.024, .015, .013), 0, .78)
    cloth = material("Woven cloth", (.26, .035, .041) if ravana else (.065, .24, .23), .08, .76)
    secondary = material("Dyed cloth", (.105, .018, .025) if ravana else (.61, .32, .08), 0, .73)
    iron = material("Blackened bronze", (.165, .115, .083), .63, .42)
    gem = material("Inset stone", (.64, .12, .072) if ravana else (.12, .57, .42), .32, .26)
    ivory = material("Ivory", (.84, .70, .5), .06, .63)
    steel = material("Steel", (.66, .63, .52), .78, .24)
    scale = 1.12 if ravana else 1
    root = joint("Fighter", (0, 0, 0))
    root.scale = (scale, scale, scale)
    hips = joint("Hips", (0, 0, .93), root)
    spine = joint("Torso", (0, 0, .12), hips)
    oval("Hip cloth", (0, 0, -.015), (.238, .142, .155), cloth, hips)
    rings("Draped waist", [(-.34, 0, 0, .255, .16), (-.18, 0, 0, .248, .157),
          (.035, 0, 0, .22, .138)], secondary, hips)
    for index in range(9):
        x = (index - 4) * .041
        line("Skirt pleat", [(x*.85, -.138, .025), (x, -.155, -.13), (x*1.23, -.166, -.33)],
             [.01, .019, .013], cloth if index % 2 else secondary, hips)
    for z in (-.31, .045, .092):
        rings("Gold border", [(z-.017, 0, 0, .248 if z < 0 else .225, .161 if z < 0 else .147),
              (z+.017, 0, 0, .248 if z < 0 else .225, .161 if z < 0 else .147)], gold, hips)
    oval("Belt buckle", (0, -.154, .067), (.078, .023, .054), light_gold, hips)
    oval("Belt stone", (0, -.175, .067), (.032, .015, .026), gem, hips)
    rings("Chest", [(-.058, 0, 0, .175, .117), (.05, 0, 0, .173, .128),
          (.17, 0, .008, .212, .143), (.28, 0, .02, .264 if ravana else .231, .149),
          (.36, 0, .013, .216, .123), (.406, 0, .005, .12, .092)], iron if ravana else skin, spine)
    for side in (-1, 1):
        oval("Pectoral", (side*.095, -.093, .263), (.126, .073, .093), gold if ravana else skin, spine)
        if ravana:
            for row in range(3):
                oval("Lamellar plate", (side*.1, -.122, .079 + row*.054), (.112, .034, .04), iron, spine)
                oval("Bronze rivet", (side*.149, -.153, .082 + row*.054), (.017, .009, .017), light_gold, spine)
    for i in range(9):
        t = (i-4)/4
        oval("Necklace bead", (t*.185, -.127 - (1-abs(t))*.036, .245+.102*abs(t)),
             (.019, .017, .019), gold, spine, 12)
    oval("Pendant", (0, -.179, .218), (.044, .022, .049), gem, spine)
    line("Sash", [(-.185, -.105, .35), (-.08, -.162, .275), (.052, -.151, .17), (.19, -.119, .00)],
         [.031, .037, .034, .028], cloth if ravana else secondary, spine)
    head = joint("Head", (0, -.011, .446), spine)
    oval("Neck", (0, 0, -.049), (.085, .078, .111), skin, head)
    rings("Face", [(.011, 0, -.001, .06, .061), (.038, 0, -.008, .094, .091),
          (.108, 0, -.005, .111, .098), (.168, 0, 0, .109, .102),
          (.224, 0, .005, .092, .093), (.247, 0, .012, .068, .068)], skin, head)
    oval("Nose", (0, -.099, .117), (.029, .043, .038), skin, head)
    oval("Lips", (0, -.098, .068), (.041, .01, .009), black, head, 12)
    for side in (-1, 1):
        oval("Ear", (side*.107, 0, .108), (.027, .026, .043), skin, head)
        oval("Earring", (side*.121, -.016, .077), (.022, .017, .029), gold, head)
        oval("Eye", (side*.047, -.099, .144), (.029, .009, .013), ivory, head)
        oval("Iris", (side*.046, -.107, .145), (.009, .004, .009), black, head)
        brow = oval("Brow", (side*.049, -.094, .166), (.036, .01, .009), black, head)
        brow.rotation_euler.y = side*.12
        if ravana:
            oval("Beard", (side*.052, -.076, .049), (.057, .045, .041), black, head)
            mustache = oval("Moustache", (side*.032, -.111, .086), (.042, .012, .009), black, head)
            mustache.rotation_euler.y = side*.25
    oval("Hair", (0, .032, .182), (.123, .109, .109), black, head)
    oval("Hair at nape", (0, .064, .058), (.101, .065, .138 if ravana else .095), black, head)
    rings("Crown", [(.185, 0, 0, .117, .113), (.219, 0, 0, .121, .116),
          (.259, 0, .007, .103, .094), (.29 if ravana else .263, 0, .014, .079, .074)], gold, head)
    for i in range(5):
        x = (i-2)*.042
        y = -.105 + abs(i-2)*.009
        tapered("Crown finial", (x, y, .224), (x*.75, y+.019, .31 + (.057 if ravana else .003)*(1-abs(i-2)/2)),
                .025, .006, light_gold, head)
    oval("Crown jewel", (0, -.117, .222), (.028, .014, .036), gem, head)
    oval("Tilaka", (0, -.101, .177), (.009, .006, .015), ivory, head)
    for side, suffix in ((-1, "L"), (1, "R")):
        arm = joint("Arm" + suffix, (side*(.238 if ravana else .22), 0, .297), spine)
        oval("Deltoid", (side*.028, 0, -.063), (.087, .092, .12), skin, arm)
        oval("Bicep", (side*.038, -.011, -.177), (.070, .077, .121), skin, arm)
        shoulder = oval("Shoulder guard", (side*.035, 0, -.037), (.122 if ravana else .074, .115, .072), gold, arm)
        shoulder.rotation_euler.y = -side*.26
        forearm = joint("Elbow" + suffix, (side*.043, 0, -.265), arm)
        oval("Forearm", (0, -.007, -.09), (.063, .066, .113), skin, forearm)
        rings("Bracer", [(-.187, 0, 0, .053, .052), (-.13, 0, 0, .062, .058),
              (-.075, 0, 0, .064, .055)], iron if ravana else gold, forearm, 16)
        oval("Bracer boss", (0, -.06, -.114), (.038, .016, .054), light_gold, forearm)
        oval("Hand", (0, -.009, -.218), (.052, .046, .067), skin, forearm)
        oval("Thumb", (-side*.043, -.025, -.211), (.018, .03, .036), skin, forearm, 12)
        thigh = joint("Leg" + suffix, (side*.121, 0, -.017), hips)
        oval("Upper leg", (side*.012, .007, -.188), (.109, .114, .24), cloth, thigh)
        for sign in (-1, 1):
            line("Trouser seam", [(sign*.055, -.076, -.05), (sign*.064, -.099, -.19), (sign*.053, -.076, -.36)],
                 [.013, .016, .009], secondary, thigh)
        shin = joint("Knee" + suffix, (side*.013, 0, -.413), thigh)
        oval("Calf", (0, .012, -.163), (.08, .082, .195), skin if not ravana else cloth, shin)
        oval("Greave", (0, -.048, -.139), (.071, .044, .14), gold if ravana else secondary, shin)
        for z in (-.23, -.30, -.366):
            rings("Leg wrap", [(z-.015, 0, .006, .062, .063), (z+.015, 0, .006, .064, .064)],
                  gold, shin, 14)
        oval("Sandal", (0, -.067, -.453), (.076, .148, .035), black, shin)
        oval("Foot", (0, -.07, -.424), (.071, .134, .038), skin if not ravana else iron, shin)
        tapered("Foot band", (-.056, -.095, -.412), (.056, -.095, -.412), .021, .021, gold, shin, 10)
    hand = bpy.data.objects["ElbowR" if ravana else "ElbowL"]
    weapon = joint("Weapon", (0, -.046, -.221), hand)
    if ravana:
        tapered("Sword grip", (0, 0, -.13), (0, 0, .125), .026, .029, black, weapon)
        oval("Sword pommel", (0, 0, -.14), (.037, .037, .031), gold, weapon)
        oval("Cross guard", (0, 0, .13), (.125, .036, .031), gold, weapon)
        for name, profiles, mat in [
            ("Chandrahara", [(.14, 0, 0, .058, .019), (.34, 0, 0, .066, .018),
                            (.62, .032, 0, .061, .015), (.87, .097, 0, .032, .011),
                            (1.01, .14, 0, .003, .003)], steel),
            ("Fuller", [(.18, 0, -.017, .012, .003), (.47, .014, -.017, .012, .003),
                        (.81, .081, -.012, .005, .002)], iron),
        ]:
            rings(name, profiles, mat, weapon, 8)
        weapon.rotation_euler.x = -.4
    else:
        points = [(0, .192, -.75), (0, -.01, -.58), (0, -.16, -.32), (0, -.185, 0),
                  (0, -.16, .32), (0, -.01, .58), (0, .192, .75)]
        line("Kodanda limbs", points, [.011, .022, .035, .043, .035, .022, .011], gold, weapon)
        tapered("Bowstring", points[0], points[-1], .004, .004, ivory, weapon, 8)
        tapered("Bow grip", (0, -.184, -.104), (0, -.184, .104), .039, .039, black, weapon)
        weapon.location.y = .125
    merge_meshes()
    export("ravana" if ravana else "rama")


def make_arena():
    clear()
    rng = random.Random(37)
    stone = [material(f"Basalt {i}", (v*1.07, v, v*.89), .06, .91)
             for i, v in enumerate((.09, .103, .115, .128, .14))]
    dark = material("Deep basalt", (.062, .058, .051), .04, .91)
    trim = material("Court inlay", (.315, .205, .096), .42, .52)
    metal = material("Brazier bronze", (.155, .091, .038), .67, .55)
    mountains = [material(f"Far ridge {i}", (v*.96, v, v*1.04), 0, 1)
                 for i, v in enumerate((.11, .145, .19))]
    box("Foundation", (0, 1, -.47), (20.5, 11, .7), dark, bevel=.06)
    for j in range(9):
        for i in range(14):
            x = (i - 6.5) * 1.43 + (.22 if j % 2 else 0)
            y = (j - 3) * 1.13
            box("Basalt paving", (x, y, -.085), (1.415, 1.11, .17), rng.choice(stone), bevel=.018)
            if j < 7 and rng.random() < .66:
                # Thin inlaid fractures and grain keep the court legible at oblique angles.
                mark = box("Stone grain", (x+rng.uniform(-.4,.4), y+rng.uniform(-.35,.35), .001),
                           (rng.uniform(.16,.62), .014, .004), rng.choice(stone))
                mark.rotation_euler.z = rng.uniform(-.5,.5)
    for y in (-1.28, -1.40, 1.28, 1.40):
        box("Ring inlay", (0, y, .005), (16.5, .035, .014), trim)
    for x in (-6, 0, 6):
        for i in range(12):
            a = i*pi/6
            obj = box("Court motif", (x+.43*cos(a), -1.72+.32*sin(a), .003), (.19,.035,.012), trim)
            obj.rotation_euler.z = a+pi/2

    def column(x, y, height, width):
        for z, size in ((.115, 1.55), (.31, 1.28), (height-.23, 1.22), (height-.08, 1.44)):
            box("Column course", (x, y, z), (width*size, width*size, .22), rng.choice(stone), bevel=.035)
        box("Carved column", (x, y, height/2), (width, width, height-.46), rng.choice(stone), bevel=.075)
        for ox in (-.27, .27):
            box("Pilaster flute", (x+ox*width, y-width*.51, height/2), (.085, .044, height-.75), dark,
                bevel=.012)

    for x in (-9, -6.9, -4.4, -2.65, 2.65, 4.4, 6.9, 9):
        column(x, 5.25, 4.35 if abs(x) <= 4.4 else 3.65, .68)
    for step in range(6):
        box("Gateway stair", (0, 3.3+step*.46, .08+step*.12), (4.62, .57, .17), rng.choice(stone), bevel=.028)
    for side in (-1, 1):
        for row in range(5):
            for i in range(8):
                x = side*(3.15+(i+.25*(row%2))*1.03)
                box("Curtain wall block", (x, 6.01, .29+row*.57), (1.012, .8, .557), rng.choice(stone), bevel=.035)
        for x in (6.2, 8.7):
            box("Colonnade lintel", (side*x, 5.38, 3.69), (3, 1.05, .33), dark, bevel=.05)
            box("Carved parapet", (side*x, 5.4, 3.95), (3.04, 1.1, .17), stone[3], bevel=.03)
    box("Gateway lintel", (0, 5.36, 4.42), (7.6, 1.19, .42), dark, bevel=.07)
    for tier in range(7):
        z = 4.68+tier*.46
        width = 7.8-tier*.79
        box("Tiered gopuram", (0, 5.59, z), (width, 1.53-tier*.12, .46), stone[tier%5], bevel=.05)
        box("Projecting cornice", (0, 5.57, z+.19), (width+.15, 1.64-tier*.12, .09), trim, bevel=.022)
        for i in range(7-tier):
            x = (i-(6-tier)/2)*.88
            oval("Roof relief", (x, 4.77+tier*.056, z), (.225,.115,.169), dark)
            oval("Roof figure", (x, 4.68+tier*.056, z), (.077,.056,.123), stone[3], segments=10)
    for x in (-.6, 0, .6):
        oval("Temple finial", (x, 5.51, 7.79), (.133,.133,.23), trim)
    for x in (-7.15, -4.2, 4.2, 7.15):
        y = 2.6 if abs(x) > 5 else 3.25
        box("Brazier plinth", (x,y,.31), (.72,.72,.63), stone[2], bevel=.045)
        box("Pedestal cap", (x,y,.64), (.84,.84,.14), stone[4], bevel=.03)
        tapered("Bronze brazier", (x,y,.7), (x,y,.91), .21,.46,metal, sides=22)
        tapered("Coal bed", (x,y,.911), (x,y,.938), .401,.393,dark, sides=22)
    for layer in range(3):
        for i in range(11):
            x = (i-5) * (4 + layer) + rng.uniform(-1,1)
            z = rng.uniform(2.5, 5.6) + layer*.76
            obj = oval("Lanka hills", (x, 10.5+layer*6, -.6), (rng.uniform(3,6),3.5,z),
                       mountains[layer], segments=12)
            obj.rotation_euler.y = rng.uniform(-.35,.35)
    merge_meshes()
    export("lanka")


make_fighter(False)
make_fighter(True)
make_arena()
