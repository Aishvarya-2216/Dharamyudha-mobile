"""Retarget supplied Mixamo FBX clips to each preserved fighter's rest skeleton."""
import json
from pathlib import Path

import bpy
from mathutils import Vector

attachments = Path('/workspace/attachments')
root = Path(__file__).resolve().parents[2]
clips = {
    'Body Hit': 'Hit To Body.fbx',
    'Head Hit': 'Hit On Back Of Head.fbx',
    'Block Impact': 'Body Block.fbx',
    'Uppercut Hit': 'Receiving An Uppercut.fbx',
    'Victory Salute': 'Victory.fbx',
    'Victory Hold': 'Victory Idle.fbx',
    'Recovery': 'Getting Up (1).fbx',
    'Defeated Kneel': 'Defeated.fbx',
    'Jab Cross Combination': 'Jab Cross.fbx',
    'Forward Kick': 'Kicking.fbx',
    'Sword Slash': 'Great Sword Slash.fbx',
    'Bow Overdraw': 'Standing Aim Overdraw.fbx',
}
report = {}
for actor, file in [('rama', 'Rama_Kodanda_Arrow_Mobile.glb'), ('ravana', 'Ravana_TenHeads_Sword_Mobile.glb')]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root / 'public/models/lanka' / file))
    target = next(obj for obj in bpy.data.objects if obj.type == 'ARMATURE')
    target.animation_data_clear()
    for obj in list(bpy.data.objects):
        if obj != target:
            bpy.data.objects.remove(obj, do_unlink=True)
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)
    target.animation_data_create()
    scene = bpy.context.scene
    scene.render.fps = 30
    target_report = {}
    for label, filename in clips.items():
        source_path = next(attachments.glob('*/' + filename))
        before = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=str(source_path))
        imported = set(bpy.data.objects) - before
        source = next(obj for obj in imported if obj.type == 'ARMATURE')
        source_action = source.animation_data.action
        start, end = map(round, source_action.frame_range)
        pairs = []
        for dst in target.pose.bones:
            src = source.pose.bones.get(dst.name)
            if src:
                src_basis = (source.matrix_world @ src.bone.matrix_local).to_quaternion()
                dst_basis = (target.matrix_world @ dst.bone.matrix_local).to_quaternion()
                pairs.append((src, dst, dst_basis.inverted() @ src_basis))
        if len(pairs) < 60:
            raise ValueError(f'{filename} maps only {len(pairs)} bones')
        for track in target.animation_data.nla_tracks:
            track.mute = True
        action = bpy.data.actions.new(label)
        target.animation_data.action = action
        source_hip = source.pose.bones['mixamorig:Hips']
        target_hip = target.pose.bones['mixamorig:Hips']
        ratio = target_hip.bone.matrix_local.translation.y / source_hip.bone.matrix_local.translation.y
        previous = {}
        for frame in range(start, end + 1):
            scene.frame_set(frame)
            for src, dst, basis in pairs:
                quat = basis @ src.matrix_basis.to_quaternion() @ basis.inverted()
                if dst.name in previous:
                    quat.make_compatible(previous[dst.name])
                previous[dst.name] = quat.copy()
                dst.rotation_mode = 'QUATERNION'
                dst.rotation_quaternion = quat
                dst.location = (0, 0, 0)
                dst.scale = (1, 1, 1)
                dst.keyframe_insert('rotation_quaternion', frame=frame - start + 1, group=dst.name)
            # Preserve pelvis height for weight transfer and recovery; keep travel in the combat simulation.
            target_hip.location = Vector((0, source_hip.location.y * ratio, 0))
            target_hip.keyframe_insert('location', frame=frame - start + 1, group=target_hip.name)
        target.animation_data.action = None
        track = target.animation_data.nla_tracks.new()
        track.name = label
        track.strips.new(label, 1, action)
        target_report[label] = {'source': filename, 'frames': end - start + 1, 'bones': len(pairs)}
        for obj in imported:
            bpy.data.objects.remove(obj, do_unlink=True)
    for track in target.animation_data.nla_tracks:
        track.mute = False
    bpy.ops.object.select_all(action='DESELECT')
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    output = root / 'public/models/lanka' / f'{actor}-combat-clips.glb'
    bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', use_selection=True,
        export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True,
        export_force_sampling=True, export_anim_slide_to_zero=True)
    report[actor] = target_report
(root / 'docs/lanka-review/imported-clips.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))
