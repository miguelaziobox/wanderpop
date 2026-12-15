"""Hillshade and stacked contour sheets from AWS Terrarium elevation samples (metres)."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,shift
folder=Path('public/city-data/alcobaca/region')
def render(level,x,y,w,h,step):
    def elevations(i,j):
        a=np.array(Image.open(f'output/dem{level}-{i}-{j}.png')).astype(float)
        return a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
    dem=np.block([[elevations(i,j) for i in range(x,x+w)] for j in range(y,y+h)])
    land=dem>0
    z=gaussian_filter(dem.clip(0),1.25)
    rng=np.random.default_rng(level)
    grain=rng.normal(size=z.shape)
    field=gaussian_filter(grain,6)*16
    steps=np.floor((z+field*step*.045)/step)
    palette=np.array([[238,214,166],[219,199,147],[194,185,123],[159,166,107],[133,150,99],[117,137,93],[106,122,88],[138,128,95],[173,152,119],[201,185,156]])
    rgb=palette[steps.clip(0,9).astype(int)].astype(float)
    coast=np.where(land,1+steps,0)
    # Plywood edge, light top bevel and soft cast shadow, lit from upper left.
    lip=np.clip(shift(coast,(1,1),order=1)-coast,0,1)
    bevel=np.clip(coast-shift(coast,(1,1),order=1),0,1)
    shadow=gaussian_filter(np.clip(shift(coast,(3,2),order=1)-coast,0,1),1.6)
    ocean=np.clip(-dem/480,0,1)
    rgb[~land]=np.array([105,159,171])-ocean[~land,None]*[32,30,18]
    ygrid,xgrid=np.indices(z.shape)
    grainline=np.sin(ygrid*.53+np.sin(xgrid*.022)*4+field*.48)
    laminate=np.sin(1.7*ygrid+.7*xgrid)
    rgb+=(field*4+grain*6+grainline*3+bevel*32-lip*(46+14*laminate)-shadow*70)[:,:,None]
    rgb+=lip[:,:,None]*[14,4,-7]
    Image.fromarray(rgb.clip(0,255).astype('uint8')).save(folder/f'relief{level}.webp',quality=89)
render(7,57,46,8,5,155)
render(11,970,776,6,6,46)
