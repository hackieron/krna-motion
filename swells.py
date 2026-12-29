"""Build periodic directional wave bands. Pack height and horizontal slopes."""
import numpy as np
from PIL import Image
rng=np.random.default_rng(92)
n=512
x,y=np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n)
def band(axis,k):
 r=np.maximum(np.hypot(x,y),1)
 spectrum=np.exp(-((r-k)/(.55*k))**2)*(.15+((x*np.cos(axis)+y*np.sin(axis))/r)**4)
 spectrum[0,0]=0
 h=np.fft.ifft2(np.fft.fft2(rng.normal(size=(n,n)))*spectrum).real
 return h/h.std()
h=band(1.2,6)+.36*band(.6,13)+.12*band(2.1,26)+.05*band(1.5,55)
dy,dx=np.gradient(h)
rgb=np.stack((h,dx*6,dy*6),2)
Image.fromarray(np.clip(128+rgb*29,0,255).astype('uint8')).save('dist/swell.png')
