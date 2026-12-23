"""Extract only CC0 cues used by combat. Source archives stay outside the app."""
import pathlib,zipfile,subprocess,json,hashlib
root=pathlib.Path(__file__).resolve().parents[2]
work=pathlib.Path('/workspace/work/beta')
selection={
 'impact-1':('sfx','hit_01.ogg'), 'impact-2':('sfx','hit_02.ogg'),
 'impact-3':('sfx','hit_03.ogg'), 'block':('sfx','hit_04.ogg'),
 'round':('sfx','gong_01.ogg'), 'victory':('sfx','gong_02.ogg'),
 'swing-1':('rpg','RPG Sound Pack/battle/swing.wav'),
 'swing-2':('rpg','RPG Sound Pack/battle/swing2.wav'),
 'sword':('rpg','RPG Sound Pack/battle/sword-unsheathe.wav'),
 'cloth':('rpg','RPG Sound Pack/inventory/cloth.wav'),
}
entries=[]
for name,(pack,path) in selection.items():
 data=zipfile.ZipFile(work/(pack+'.zip')).read(path)
 source=work/(name+pathlib.Path(path).suffix);source.write_bytes(data)
 output=root/'public/audio/combat'/ (name+'.mp3')
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(source),'-af','loudnorm=I=-20:TP=-3:LRA=7','-ac','1','-ar','44100','-c:a','libmp3lame','-q:a','4',str(output)],check=True)
 url='https://opengameart.org/content/'+('100-cc0-sfx' if pack=='sfx' else 'rpg-sound-pack')
 entries.append({'path':str(output.relative_to(root/'public')),'source':url,'sourceFile':path,'author':'rubberduck' if pack=='sfx' else 'artisticdude','license':'CC0-1.0','bytes':output.stat().st_size,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'processing':'mono 44.1 kHz MP3, -20 LUFS / -3 dBTP; FFmpeg'})
(root/'docs/beta/audio-manifest.json').write_text(json.dumps(entries,indent=2)+'\n')
print('Prepared',len(entries),'sampled cues,',sum(e['bytes'] for e in entries),'bytes')
