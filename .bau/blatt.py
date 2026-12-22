import sys
from PIL import Image
aus,b=sys.argv[1],int(sys.argv[2]); I=[Image.open(p).convert('RGB') for p in sys.argv[3:]]
I=[i.resize((b,i.size[1]*b//i.size[0])) for i in I]
s=Image.new('RGB',(sum(i.size[0] for i in I)+6*(len(I)-1),max(i.size[1] for i in I)),(255,0,255)); x=0
for i in I: s.paste(i,(x,0)); x+=i.size[0]+6
s.save(aus)
