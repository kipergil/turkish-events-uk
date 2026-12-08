import math
DEEP="#14215E"; NAVY="#1A2C78"; COB="#2348B8"; MID="#3D63D6"; SKY="#7F9CF2"; ICE="#DCE5FB"; GOLD="#E8B54A"
def wrap(body, bg=NAVY):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{bg}"/>{body}</svg>'

# A: tesserae grid; star picked out in light tiles
def opt_a():
    n=11; cell=4.9; gap=0.75; size=n*cell; o=(64-size)/2; c=(n-1)/2
    tones=[COB,"#2A52C4",NAVY,"#2E58CC","#1F3FA6"]
    out=[]
    for i in range(n):
        for j in range(n):
            dx,dy=abs(i-c),abs(j-c)
            inside=max(dx,dy)<=2 or dx+dy<=4          # square + diamond = eight-point star
            edge=inside and not (max(dx,dy)<=1 or dx+dy<=3)
            if dx==0 and dy==0: col=GOLD
            elif max(dx,dy)<=1 and dx+dy<=1: col=COB
            elif edge: col=SKY
            elif inside: col=ICE
            else: col=tones[(i*7+j*3+i*j)%len(tones)]
            x=o+i*cell+gap/2; y=o+j*cell+gap/2; w=cell-gap
            out.append(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{w:.2f}" rx="0.7" fill="{col}"/>')
    return wrap("".join(out), DEEP)

# B: four glazed tiles; the eight-point star sits on the shared corner, quarter stars in the outer corners
def star(cx,cy,r,fill):
    s=r*0.74
    return (f'<g fill="{fill}"><rect x="{cx-s:.2f}" y="{cy-s:.2f}" width="{2*s:.2f}" height="{2*s:.2f}"/>'
            f'<rect x="{cx-s:.2f}" y="{cy-s:.2f}" width="{2*s:.2f}" height="{2*s:.2f}" transform="rotate(45 {cx} {cy})"/></g>')
def opt_b():
    b=[]
    tiles=[(5,5,COB),(32,5,MID),(5,32,MID),(32,32,COB)]
    for x,y,c in tiles: b.append(f'<rect x="{x}" y="{y}" width="27" height="27" fill="{c}"/>')
    b.append('<clipPath id="t"><rect x="5" y="5" width="54" height="54"/></clipPath><g clip-path="url(#t)">')
    for (cx,cy) in [(5,5),(59,5),(5,59),(59,59)]: b.append(star(cx,cy,11,SKY))
    b.append(star(32,32,17,ICE))
    b.append(f'<circle cx="32" cy="32" r="7.5" fill="{COB}"/><circle cx="32" cy="32" r="3.4" fill="{GOLD}"/>')
    b.append('</g>')
    b.append(f'<path d="M32 5V59M5 32H59" stroke="{DEEP}" stroke-width="1.6"/>')
    b.append(f'<rect x="5" y="5" width="54" height="54" fill="none" stroke="{DEEP}" stroke-width="1.6"/>')
    return wrap("".join(b), DEEP)

# C: star built from 16 triangular tesserae in alternating blues, ring of small tiles
def opt_c():
    b=[]; cx=cy=32
    # ring of square tesserae
    for k in range(24):
        a=2*math.pi*k/24; r=26.5
        x=cx+r*math.cos(a); y=cy+r*math.sin(a)
        col=[COB,MID,SKY][k%3]
        b.append(f'<rect x="{x-1.9:.2f}" y="{y-1.9:.2f}" width="3.8" height="3.8" rx="0.6" fill="{col}" transform="rotate({math.degrees(a):.1f} {x:.2f} {y:.2f})"/>')
    # 8-point star outline points
    R,r=21,13.5
    pts=[]
    for k in range(16):
        a=math.pi/2+2*math.pi*k/16 - math.pi/16*0
        rad=R if k%2==0 else r
        pts.append((cx+rad*math.cos(a), cy+rad*math.sin(a)))
    cols=[ICE,SKY]
    for k in range(16):
        p1=pts[k]; p2=pts[(k+1)%16]
        b.append(f'<path d="M{cx} {cy}L{p1[0]:.2f} {p1[1]:.2f}L{p2[0]:.2f} {p2[1]:.2f}Z" fill="{cols[k%2]}" stroke="{NAVY}" stroke-width="0.9" stroke-linejoin="round"/>')
    b.append(f'<circle cx="32" cy="32" r="6" fill="{COB}" stroke="{NAVY}" stroke-width="0.9"/><circle cx="32" cy="32" r="2.6" fill="{GOLD}"/>')
    return wrap("".join(b), NAVY)

for name,f in [("a",opt_a),("b",opt_b),("c",opt_c)]:
    open(f"logo-{name}.svg","w").write(f())
print("ok")
