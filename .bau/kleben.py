import sys
from PIL import Image
D='/tmp/claude-0/s/355052759298/scratchpad/motte/'
aus,mass,*n=sys.argv[1:]
I=[Image.open(D+x+'.png').convert('RGB') for x in n]
s=Image.new('RGB',(sum(i.size[0] for i in I),max(i.size[1] for i in I)))
x=0
for i in I: s.paste(i,(x,0)); x+=i.size[0]
m=float(mass); s.resize((int(s.size[0]*m),int(s.size[1]*m)),Image.LANCZOS).save(D+aus+'.png')
