from build import BLUE, K, M, RED, YEL, arr, box, line, node, t


def figures(d):
    matrix = [t(65, 107, d['scope'], 49, K, 700, 'start'),
              t(1533, 105, d['title'], 35, M, 500, 'end')]
    for j, col in enumerate(('photos', 'old', 'tax')):
        x = 355 + j*401
        matrix.append(node(x, 168, 376, 152, d[col]))
        for i, row in enumerate(('view', 'move', 'delete')):
            y = 356 + i*166
            if j == 0:
                matrix.extend([box(66, y, 260, 140, YEL), t(196, y+85, d[row], 42, K, 700)])
            allowed = (row, col) in {('view', 'photos'), ('view', 'old'), ('move', 'photos')}
            matrix.append(node(x, y, 376, 140, d['ok' if allowed else 'deny'],
                               YEL if allowed else RED, 41))
    checks = [node(52, 49, 388, 104, d['request'], BLUE, 33), arr('M246 155V232')]
    for i, key in enumerate(('tools', 'path', 'access')):
        x = 52 + 438*i
        checks.extend([
            node(x, 244, 360, 155, d[key], YEL, 36, 31),
            arr(f'M{x+362} 321H{x+426}'), t(x+398, 295, d['yes'], 30),
            line(f'M{x+180} 401V542', K, 5),
            t(x+206, 494, d['no'], 32, K, 500, 'start'),
        ])
    checks.extend([
        node(1366, 244, 186, 155, d['run'], YEL, 35),
        line('M232 542H1108', K, 5), arr('M366 542V644'),
        node(52, 656, 628, 145, d['block'], RED, 39),
        arr('M682 728H749'), node(761, 656, 394, 145, d['reason'], YEL, 33),
        arr('M1157 728H1224'), node(1236, 656, 316, 145, d['model'], BLUE, 33),
    ])
    return {'permission-matrix': matrix, 'boundary-check': checks}
