"""A chama da vela vista de cima, pintada sobre a foto."""
import numpy as np


def chama(im):
    """A chama vista de cima: clarão quente e uma gota acesa sobre o pavio, pintados sobre a foto."""
    h,w=im.shape[:2]; px=w/.75
    y,x=np.mgrid[0:h,0:w].astype(float); x=(x-w/2)/px; y=(y-h/2)/px
    r=np.hypot(x,y)
    brilho=np.exp(-(r/.085)**2)*.6
    im[...,:3]=im[...,:3]+(np.array([1,.62,.18])-im[...,:3])*(brilho*(im[...,3]>0))[...,None]
    # gota apontando para cima e à direita, para longe do pavio
    u=(x*.707-y*.707); v=(x*.707+y*.707)
    for comp,larg,cor in ((.105,.030,(1,.50,.04)),(.075,.020,(1,.80,.22)),(.045,.011,(1,.97,.78))):
        t=np.clip((u+.012)/comp,0,1)
        meia=larg*np.sin(np.pi*np.clip(t,0,1)**.65)
        m=np.clip((meia-np.abs(v))*px/2+.5,0,1)*((u>-.012)&(u<-.012+comp))
        im[...,:3]=im[...,:3]*(1-m[...,None])+np.array(cor)*m[...,None]
        im[...,3]=np.maximum(im[...,3],m)
    return im
