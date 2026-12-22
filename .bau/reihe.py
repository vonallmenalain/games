import sys
from PIL import Image
aus=sys.argv[1]; h=int(sys.argv[2]); I=[Image.open(p).convert("RGB") for p in sys.argv[3:]]
I=[i.resize((i.size[0]*h//i.size[1],h),Image.LANCZOS) for i in I]
s=Image.new("RGB",(sum(i.size[0] for i in I)+6*(len(I)-1),h)); x=0
for i in I: s.paste(i,(x,0)); x+=i.size[0]+6
s.save(aus)
