# The last step of every export here: the .glb just written is packed for the page by pack.mjs
# beside this file, its vertex and index data meshopt-compressed as the page's reader unpacks them
# (world/ships/glb.js). pack.mjs proves the packed file against the one written, triangle for
# triangle, before it takes its place, and prints the PASS line; a file it cannot prove is left as
# written, which the page reads just as well.
#
# It needs node, which the bridge runs on anyway (HERDR_WORLD_NODE names another one). Without it
# the file is left as written and a WARNING says so. HERDR_WORLD_PACK=off leaves every file as
# written: Blender's own importer does not read a packed file, so a model meant to be opened in
# Blender again is exported that way.
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PACKER = os.path.join(HERE, 'pack.mjs')


def pack(path):
    """Packs the .glb at path in place. Gives (bytes as written, bytes now): the same twice when
    it was left as written."""
    written = os.path.getsize(path)
    if os.environ.get('HERDR_WORLD_PACK') == 'off':
        print('NOT PACKED (HERDR_WORLD_PACK=off):', path)
        return written, written
    node = os.environ.get('HERDR_WORLD_NODE') or shutil.which('node')
    if not node:
        print('WARNING: not packed, no node on the PATH:', path, '(run "node world/blender/pack.mjs', path + '" later)')
        return written, written
    try:
        done = subprocess.run([node, PACKER, path], capture_output=True, text=True, timeout=600)
    except (OSError, subprocess.TimeoutExpired) as error:
        print('WARNING: not packed:', path, repr(error))
        return written, written
    for line in (done.stdout + done.stderr).splitlines():
        if line.strip():
            print('PACK', line)
    if done.returncode != 0:
        print('WARNING: not packed, left as written:', path)
    return written, os.path.getsize(path)
