from build import BLUE, K, L, M, W, YEL, arr, box, line, node, t


def figures(d):
    parts = [
        box(45, 40, 1140, 820, 'none', M, '14 12'),
        t(90, 101, d['agent'], 42, K, 700, 'start'),
        box(90, 132, 1050, 690, W, YEL, sw=9),
        t(135, 202, d['harness'], 42, K, 700, 'start'),
        t(1385, 170, d['world'], 38, K, 700),
        node(280, 392, 430, 166, d['model'], BLUE, 48, 34),
        node(873, 410, 227, 130, d['tools'], YEL, 42),
        arr('M712 451H861'), arr('M871 499H722'),
        arr('M1102 451H1235'), arr('M1245 499H1112'),
        box(1247, 233, 276, 484, W, L),
    ]
    for i, key in enumerate(('folders', 'web', 'mail', 'apps')):
        y = 233 + i*121
        if i:
            parts.append(line(f'M1272 {y}H1498'))
        parts.append(t(1385, y+74, d[key], 36))
    for i, key in enumerate(('task', 'context', 'access', 'stop', 'trace', 'verify')):
        parts.append(node(130 + i%3*330, 232 + i//3*418, 310, 126, d[key], YEL, 36, 32))

    diagnosis = [
        t(378, 97, d['issue'], 38, K, 700),
        t(1180, 97, d['fix'], 38, K, 700),
    ]
    for i, (question, remedy) in enumerate(zip(
        ('toolok', 'scope', 'info', 'rules'), ('connect', 'limit', 'date', 'gate')
    )):
        y = 144 + i*151
        diagnosis.extend([
            node(80, y, 600, 89, f"{i+1}   {d[question]}"),
            arr(f'M682 {y+45}H830'), t(756, y+26, d['no'], 32),
            node(842, y, 680, 89, d[remedy], YEL, 37),
            arr(f'M380 {y+91}V{y+141}'), t(437, y+132, d['yes'], 31),
        ])
    diagnosis.append(node(80, 748, 1442, 110, d['review'], BLUE, 42))
    return {'harness-parts': parts, 'whose-fault': diagnosis}
