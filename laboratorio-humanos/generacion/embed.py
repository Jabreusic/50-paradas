from pathlib import Path
import base64,json,gzip,re
src=Path('lab')
def encode(data):return base64.b64encode(data).decode()
def table(sub,conv):
 return json.dumps({p.stem:conv(p.read_bytes()) for p in sorted((src/sub).glob('*'))},separators=(',',':'))
h=(src/'index.html').read_text().replace('<link rel="stylesheet" href="estudio.css">','<style>'+(src/'estudio.css').read_text()+'</style>')
h=re.sub(r'<script src="(.*?)"></script>',lambda m:'<script>\n'+(src/m[1]).read_text().replace('</script','<\\/script')+'\n</script>',h)
licenses='\n'.join(p.read_text() for p in (src/'licencias').glob('*'))
config='<script>window.P50Packed='+table('modelos',lambda b:encode(gzip.compress(b,compresslevel=5,mtime=0)))+';window.P50Thumb='+table('retratos',lambda b:'data:image/jpeg;base64,'+encode(b))+';</script>'
h=h.replace('<script>',config+'\n<script>',1).replace('</body>','<script type="text/plain" id="creditos">'+licenses+'</script></body>')
Path('/mnt/data/Parada50-Laboratorio.html').write_text(h)
