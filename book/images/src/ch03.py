from build import BLUE, K, L, PUR, RED, W, YEL, arr, box, line, node, t


def figures(d):
    loop = [
        node(53, 70, 296, 116, d['user'], PUR, 34), arr('M351 128H438'),
        node(450, 70, 431, 116, d['model'], BLUE, 35), arr('M883 128H966'),
        node(978, 70, 283, 116, d['call'], W, 33),
        arr('M1263 128H1332'), t(1300, 105, d['no'], 31),
        node(1344, 70, 223, 116, d['end'], BLUE, 31),
        arr('M1120 188V286'), t(1174, 250, d['yes'], 32),
        node(984, 298, 506, 136, d['before'], YEL),
        arr('M1237 436V500'), node(984, 512, 506, 103, d['run'], YEL),
        arr('M1237 617V678'), node(984, 690, 506, 136, d['after'], YEL),
        arr('M982 758H902'), node(516, 690, 374, 136, d['write'], YEL, 36),
        arr('M514 758H434'), node(53, 690, 369, 136, d['turn'], YEL),
        arr('M238 688V515'), t(266, 607, d['hit'], 34, K, 500, 'start'),
        node(53, 392, 369, 111, d['stop'], RED),
        arr('M370 688V640H666V198'), t(690, 420, d['more'], 35, K, 500, 'start'),
    ]
    trace = [t(68, 103, d['title'], 48, K, 700, 'start'),
             box(65, 158, 1470, 550, W, L, sw=3), box(65, 158, 1470, 110, YEL)]
    edges = (65, 218, 520, 1050, 1360, 1535)
    for x in edges[1:-1]:
        trace.append(line(f'M{x} 270V706'))
    for i, key in enumerate(('head', 'one', 'two', 'three', 'four')):
        y = 158 + i*110
        if i > 1:
            trace.append(line(f'M67 {y}H1533'))
        for j, value in enumerate(d[key].split('|')):
            trace.append(t((edges[j]+edges[j+1])/2, y+68, value,
                           36 if not i else 34, K, 700 if not i or not j else 500))
    trace.append(node(65, 751, 1470, 103, d['reason'], BLUE, 39))
    return {'agent-loop': loop, 'trace': trace}
