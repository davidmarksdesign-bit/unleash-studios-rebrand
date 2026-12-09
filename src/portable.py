from pathlib import Path
import base64,re,mimetypes
p=Path(__file__).resolve().parents[1]
source=p/'public'
def url(path):
 f=source/path
 mime='model/gltf-binary' if f.suffix=='.glb' else mimetypes.guess_type(path)[0]
 return 'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode()
s=(source/'index.html').read_text()
# Offline assets are inlined below. Don't embed the same GLBs again as preload hints.
s=re.sub(r'<link [^>]*data-startup-preload[^>]*>\n?', '', s)
s=re.sub(r'href="(assets/[^"]+)"',lambda m:'href="'+url(m[1])+'"',s)
s=re.sub(r'src="(assets/[^"]+)"',lambda m:'src="'+url(m[1])+'"',s)
style=(source/'site.css').read_text()
style=re.sub(r'url\((assets/[^)]+)\)',lambda m:'url('+url(m[1])+')',style)
s=s.replace('<link rel="stylesheet" href="site.css">','<style>'+style+'</style>')
app=(source/'app.js').read_text()
for f in ('imac.glb','logo.glb'):
 app=app.replace('assets/'+f,url('assets/'+f))
s=s.replace('<script type="module" src="app.js"></script>','<script type="module">'+app.replace('</script','<\\/script')+'</script>')
(p/'Unleash iMac Hero.html').write_text(s)
