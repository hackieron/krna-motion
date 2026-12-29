from PIL import Image,ImageFilter
from glob import glob
frames=[Image.open(p).convert("RGBA").filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(.8)) for p in sorted(glob('/tmp/drops/*.png'))]
frames[0].save('dist/rain.webp',save_all=True,append_images=frames[1:],loop=0,duration=65,quality=74,method=3)
frames[0].save('dist/still.webp',quality=85)
