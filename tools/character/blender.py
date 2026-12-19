"""Clean a generated GLB and optionally retarget Mixamo FBX clips.

Run via blender -b -t 2 --python-exit-code 1 --python tools/character/blender.py -- ...
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


def cleanup(obj):
    if obj.data.shape_keys:
        return
    mesh = bmesh.new()
    try:
        mesh.from_mesh(obj.data)
        loose = [vertex for vertex in mesh.verts if not vertex.link_faces]
        if loose:
            bmesh.ops.delete(mesh, geom=loose, context="VERTS")
        bmesh.ops.dissolve_degenerate(mesh, dist=1e-8, edges=list(mesh.edges))
        mesh.to_mesh(obj.data)
    finally:
        mesh.free()
    obj.data.update()


def normalize(objects, angle):
    mesh_objects = [obj for obj in objects if obj.type == "MESH"]
    if not mesh_objects:
        raise ValueError("No mesh geometry was imported.")
    root = bpy.data.objects.new("RamaAsset", None)
    bpy.context.scene.collection.objects.link(root)
    for obj in objects:
        if obj.parent is None:
            obj.parent = root
    root.rotation_euler.z = math.radians(angle)
    bpy.context.view_layer.update()
    limits = [obj.matrix_world @ Vector(corner) for obj in mesh_objects for corner in obj.bound_box]
    minimum = [min(point[axis] for point in limits) for axis in range(3)]
    maximum = [max(point[axis] for point in limits) for axis in range(3)]
    height = maximum[2] - minimum[2]
    if height < 1e-5:
        raise ValueError("The model has no measurable upright height.")
    factor = 1.8 / height
    root.scale = (factor,) * 3
    root.location = (-factor * (minimum[0] + maximum[0]) / 2,
                     -factor * (minimum[1] + maximum[1]) / 2, -factor * minimum[2])
    return mesh_objects


def retarget(target, name, source_path, bone_map):
    imported = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(source_path))
    extra = set(bpy.data.objects) - imported
    source = next((obj for obj in extra if obj.type == "ARMATURE"), None)
    animation = source and source.animation_data and source.animation_data.action
    if not animation:
        raise ValueError(f"{source_path} contains no animated armature.")
    bases = {}
    for source_name, target_name in bone_map.items():
        src, dst = source.pose.bones.get(source_name), target.pose.bones.get(target_name)
        if src is None or dst is None:
            raise ValueError(f"Unmapped source or target bone: {source_name} -> {target_name}")
        src_basis = (source.matrix_world @ src.bone.matrix_local).to_quaternion()
        dst_basis = (target.matrix_world @ dst.bone.matrix_local).to_quaternion()
        bases[dst.name] = (src, dst, dst_basis.inverted() @ src_basis)
    target.animation_data_create()
    motion = bpy.data.actions.new(name)
    target.animation_data.action = motion
    start, end = map(round, animation.frame_range)
    scene = bpy.context.scene
    previous = {}
    # In-place retargeting copies the rest-relative rotations, not root travel.
    for frame in range(start, end + 1):
        scene.frame_set(frame)
        for src, dst, basis in bases.values():
            rotation = basis @ src.matrix_basis.to_quaternion() @ basis.inverted()
            if dst.name in previous:
                rotation.make_compatible(previous[dst.name])
            previous[dst.name] = rotation.copy()
            dst.rotation_mode = "QUATERNION"
            dst.rotation_quaternion = rotation
            dst.keyframe_insert(data_path="rotation_quaternion", frame=frame - start + 1, group=dst.name)
    target.animation_data.action = None
    track = target.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, motion)
    for obj in extra:
        bpy.data.objects.remove(obj, do_unlink=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--rotate", type=float, default=0, help="Blender Z rotation. Viewer expects front toward Blender -Y.")
    parser.add_argument("--keep-transform", action="store_true")
    parser.add_argument("--bone-map", type=Path, help="JSON mapping Mixamo bone names to destination bone names.")
    parser.add_argument("--clip", nargs=2, action="append", default=[], metavar=("NAME", "FBX"))
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not args.input.is_file() or args.input.suffix.lower() != ".glb":
        parser.error("Input must be an existing GLB.")
    if args.output.exists() or args.output.suffix.lower() != ".glb":
        parser.error("Output must be a new GLB.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.input.resolve()))
    objects = list(bpy.context.scene.objects)
    if not args.keep_transform:
        normalize(objects, args.rotate)
    for obj in objects:
        if obj.type == "MESH" and not any(modifier.type == "ARMATURE" for modifier in obj.modifiers):
            cleanup(obj)
    if args.clip:
        if not args.bone_map:
            parser.error("Retargeting requires a reviewed --bone-map.")
        if len({name for name, _ in args.clip}) != len(args.clip):
            parser.error("Clip names must be unique.")
        arms = [obj for obj in objects if obj.type == "ARMATURE"]
        if len(arms) != 1:
            parser.error("Retargeting requires exactly one destination armature.")
        bone_map = json.loads(args.bone_map.read_text())
        if len(bone_map) < 15 or len(set(bone_map.values())) != len(bone_map):
            parser.error("Map at least 15 distinct source and destination bones.")
        bpy.context.scene.render.fps = 30
        arms[0].animation_data_clear()
        for name, fbx in args.clip:
            retarget(arms[0], name, Path(fbx).resolve(), bone_map)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(args.output.resolve()), export_format="GLB",
        export_animation_mode="NLA_TRACKS" if args.clip else "ACTIONS",
        export_yup=True, export_all_influences=False,
    )


if __name__ == "__main__":
    main()
