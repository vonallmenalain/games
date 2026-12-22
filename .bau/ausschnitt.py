import sys
from PIL import Image
D='/tmp/claude-0/s/355052759298/scratchpad/motte/'
q,aus,x,y,w,h,m=sys.argv[1:]
i=Image.open(D+q+'.png').convert('RGB').crop((int(x),int(y),int(x)+int(w),int(y)+int(h)))
i.resize((int(int(w)*float(m)),int(int(h)*float(m))),Image.LANCZOS).save(D+aus+'.png')
