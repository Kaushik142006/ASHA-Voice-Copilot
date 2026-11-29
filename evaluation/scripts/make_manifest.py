import json,struct,wave
from pathlib import Path
out=[]
for lang in ('hi','mr','kn','ta'):
 for line in Path(f'evaluation/scripts/{lang}.jsonl').read_text().splitlines():
  row=json.loads(line)
  audio=Path('evaluation/scripts/mock-audio')/f"{row['id']}.wav"
  audio.parent.mkdir(parents=True,exist_ok=True)
  if not audio.exists():
   with wave.open(str(audio),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b'\0\0'*1600)
  out.append({'clip':str(audio),'lang':lang,'reference_text':row['text'],'expected':row['expected'],'is_urgent':row['is_urgent'],'speaker_id':'fictional-script','cloud_upload_licensed':False})
Path('evaluation/manifest.dry-run.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print(f'Wrote manifest for {len(out)} fictional clips (mock audio is silence, dry-run only).')
