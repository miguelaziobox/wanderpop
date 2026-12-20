"""Alcobaça only. Restore the EN 8 roundabout's IC9 ramps in the vehicle layer.

Run standalone after outer_streets, before exporting the road deck and baking
ground34. The main IC9 interchange lies outside the urban terrain.
"""
import json
from alcobaca_setbacks import base, local, read, root


def add_ic9(extra, elements):
    # Only the two slips and their shared approach. Keep trunk roads out of
    # pedestrian routing, and never import the rest of the motorway network.
    ids = (849054031, 255788781, 849054030, 849054504, 849054505, 581290539)
    ways = {e['id']: e for e in elements if e['type'] == 'way' and e['id'] in ids}
    coords = {e['id']: (e['lon'], e['lat']) for e in elements if e['type'] == 'node'}
    nodes = {n['id']: n for n in extra['nodes']}
    access = {f'way/{i}' for i in ids}
    edges = [e for e in extra['edges'] if e.get('osmId') not in access]
    # RoadGrade reserves 6 metres for the shoulder and junction cap.
    grid = read(base/'urban_grid.json')
    east = local(*grid['boundsWgs84'][2:])[0] - 7
    for i in ids:
        way = ways[i]
        tags = way['tags']
        assert tags['highway'] == 'trunk_link' and tags['foot'] == 'no'
        prev = None
        for n in way['nodes']:
            lon, lat = coords[n]
            key = f'n_{n}'
            if local(lon, lat)[0] > east:
                # The last mapped segment spans the terrain boundary. Clip
                # it here so RoadNetwork doesn't drop the entire segment.
                a = nodes[prev]
                x = local(a['lon'], a['lat'])[0]
                t = (east - x) / (local(lon, lat)[0] - x)
                lon = a['lon'] + t * (lon - a['lon'])
                lat = a['lat'] + t * (lat - a['lat'])
                key = 'ic9_east'
            nodes[key] = dict(id=key, lon=lon, lat=lat)
            if prev:
                edges.append({'from': prev, 'to': key, 'osmId': f'way/{i}',
                              'highway': tags['highway'], 'lanes': int(tags['lanes']),
                              'name': 'Acesso ao IC9'})
            if key == 'ic9_east':
                break
            prev = key
    extra.update(nodes=list(nodes.values()), edges=edges)


if __name__ == '__main__':
    path = base/'extra_roads.json'
    extra = read(path)
    add_ic9(extra, json.loads((root/'output/city17.json').read_text(encoding='utf-8-sig'))['elements'])
    path.write_text(json.dumps(extra, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
