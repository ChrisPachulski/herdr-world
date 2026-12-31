"""Tail art in outboard coordinates. Texture rows run from bottom to top."""
import math
import numpy as np

# Stroke skeletons in a 6 x 8 em. A second path marks the crossbar.
TYPE = {
    'P': ['00084867655404'],
    'L': ['080060'],
    'A': ['00284860','1454'],
    'N': ['00086068'],
    'E': ['68080060','0454'],
    'T': ['0868','3830'],
    'X': ['0860','0068'],
    'R': ['00084867655404','3460'],
    'S': ['674818070524546361401001'],
}


def insignia(rgb):
    size = 1024
    y,x = (np.mgrid[:size,:size].astype(np.float32)+.5-size/2)/(size/2.7)
    art = np.full((size,size,3),np.array(rgb)**(1/2.2),dtype=np.float32)
    ink, cream, red, green = (.028,.042,.03), (1.,.983,.765), (.80,.018,.075), (.29,.89,.50)
    angle = .51
    u = x*math.cos(angle)+y*math.sin(angle)
    v = y*math.cos(angle)-x*math.sin(angle)
    radius = np.hypot(x,y)
    for thickness,colour in ((.057,ink),(.033,(1.,1.,.95))):
        for offset,length in ((.08,1.19),(-.08,1.31)):
            art[(abs(v-offset)<thickness)&(u>-length)&(u<-.38)] = colour
    for r,colour in [(1.01,ink),(.979,cream),(.946,ink),(.906,cream),(.593,ink),(.549,red)]:
        art[radius<r] = colour
    art[(u>-.94)&(u<-.34)&(abs(abs(v)-.08)<.019)] = ink

    for direction, word, spacing in [(1,'PLANET',.337),(-1,'EXPRESS',.297)]:
        for index,letter in enumerate(word):
            theta = (index-(len(word)-1)/2)*spacing
            local = np.arctan2(u,direction*v)-theta
            selected = (abs(local)<spacing*.5)&(radius<.91)&(radius>.598)
            X = local[selected]*.75/(spacing*.076) + 3
            Y = direction*(radius[selected]-.749)/.029 + 4
            mask = np.zeros(X.shape,dtype=bool)
            for stroke in TYPE[letter]:
                p = np.array(list(map(int,stroke))).reshape(-1,2)
                for (x0,y0),(x1,y1) in zip(p,p[1:]):
                    dx,dy = x1-x0,y1-y0
                    t = np.clip(((X-x0)*dx+(Y-y0)*dy)/(dx*dx+dy*dy),0,1)
                    mask |= (X-x0-t*dx)**2+(Y-y0-t*dy)**2 < .99
            art[selected] = np.where(mask[:,None],ink,art[selected])

    # Green dart with swept fins and a narrow waist at the tail.
    d = abs(v)
    for bleed,dye in ((.037,ink),(0,green)):
        q = np.maximum(d-bleed,0)
        fuselage = ((u-.39)/(.72+bleed))**2+(q/.133)**2 < 1
        swept = (u>-.27-bleed-.55*q)&(u<.12+bleed-1.27*q)&(q<.327)
        art[fuselage | swept] = dye
    art[(u>.17)&(u<.98)&(abs(v-.021)<.011)] = ink
    art[(u>.21)&(u<.87)&(abs(v-.077)<.011)] = [.63,1.,.71]
    return art
