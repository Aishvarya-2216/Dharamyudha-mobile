"""Import the unchanged supplied Rama GLB and pack its images into an editable Blender project."""
import sys
from pathlib import Path

import bpy

source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
bpy.context.scene.render.fps = 30
bpy.ops.file.pack_all()
output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)
