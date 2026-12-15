"""Bake continuous traffic loops from directed OSM ways already rendered by WanderPop."""
import math
import networkx as nx

def circuits(ways, nd, graphs):
    visible={tuple(sorted((int(e['from'][2:]),int(e['to'][2:])))) for g in graphs for e in g['edges']
             if e['from'].startswith('n_') and e['to'].startswith('n_') and e['from'][2:].isdigit() and e['to'][2:].isdigit()}
    roads=nx.DiGraph()
    for w in ways.values():
        t=w.get('tags',{})
        if t.get('highway') not in ('primary','secondary','tertiary','residential','unclassified'):continue
        if t.get('access') in ('no','private') or t.get('motor_vehicle')=='no':continue
        one=t.get('oneway','yes' if t.get('junction')=='roundabout' else 'no')
        for a,b in zip(w['nodes'],w['nodes'][1:]):
            if tuple(sorted((a,b))) not in visible:continue
            if max(math.hypot(*nd[a]),math.hypot(*nd[b]))>1430:continue
            if math.dist(nd[a],nd[b])<.1:continue
            if one!='-1':roads.add_edge(a,b)
            if one not in ('yes','1','true'):roads.add_edge(b,a)
    # A vertex represents an incoming lane. Disallow immediate U-turns.
    turns=nx.DiGraph()
    for a,b in roads.edges:
        for c in roads[b]:
            if c==a:continue
            dx,dy=nd[b][0]-nd[a][0],nd[b][1]-nd[a][1]
            ux,uy=nd[c][0]-nd[b][0],nd[c][1]-nd[b][1]
            cosine=(dx*ux+dy*uy)/(math.hypot(dx,dy)*math.hypot(ux,uy))
            if cosine>-.82:turns.add_edge((a,b),(b,c),weight=math.hypot(ux,uy)+8*(1-cosine))
    routes=[]
    used=set()
    for edge in sorted(turns,key=lambda e:math.hypot(*nd[e[0]])):
        if edge in used:continue
        choices=[]
        for nxt in turns[edge]:
            try:chain=nx.shortest_path(turns,nxt,edge,weight='weight')
            except nx.NetworkXNoPath:continue
            if len(chain)<4:continue
            length=sum(math.dist(nd[u],nd[v]) for u,v in chain)
            if length<95 or length>5500:continue
            shared=sum(math.dist(nd[u],nd[v]) for u,v in chain if (u,v) in used)
            if shared<.57*length:choices.append((length+shared*2,chain))
        if not choices:continue
        _,chain=min(choices)
        used.update(chain)
        routes.append([[nd[u] for u,v in chain]+[nd[chain[-1][1]]],2.1,True])
    return routes

if __name__=='__main__':
    from pathlib import Path
    import json
    from pyproj import Transformer
    d=Path('public/city-data/alcobaca')
    features=json.loads(Path('output/city17.json').read_text(encoding='utf-8-sig'))['elements']
    projection=Transformer.from_crs(4326,3857,always_xy=True)
    origin=projection.transform(-8.978628,39.548594)
    scale=math.cos(math.radians(39.548594))
    def local(node):
        x,y=projection.transform(node['lon'],node['lat'])
        return round((x-origin[0])*scale,2),round((y-origin[1])*scale,2)
    nd={e['id']:local(e) for e in features if e['type']=='node'}
    ways={e['id']:e for e in features if e['type']=='way'}
    realm=json.loads((d/'realm.json').read_text(encoding='utf8'))
    loops=circuits(ways,nd,[json.loads((d/f).read_text()) for f in ('pedestrian_graph.json','extra_roads.json')])
    assert len(loops)>10
    print(len(loops),sum(len(p) for p,_,_ in loops))
    realm['routes']=[r for r in realm['routes'] if not r[1]]+loops
    (d/'realm.json').write_text(json.dumps(realm,separators=(',',':'),ensure_ascii=False),encoding='utf8')

