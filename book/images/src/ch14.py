from build import K, L, M, PUR, RED, W, YEL, arr, box, line, node, t


def figures(d):
    loop = [
        node(60, 83, 366, 151, d['base'], W, 40), arr('M428 159H524'),
        node(536, 83, 447, 151, d['change'], W, 38), arr('M985 159H1080'),
        node(1092, 83, 448, 151, d['test'], YEL, 38), arr('M1316 236V331'),
        box(1092, 343, 448, 311, W, K), t(1316, 412, d['compare'], 34, K, 700),
        node(1120, 448, 392, 77, d['auto'], YEL, 31),
        node(1120, 547, 392, 77, d['blind'], PUR, 32), arr('M1090 498H1007'),
        node(524, 424, 471, 148, d['better'], W, 33),
        arr('M522 498H438'), t(480, 472, d['yes'], 32),
        node(60, 424, 366, 148, d['keep'], YEL, 37), arr('M243 422V246'),
        arr('M760 574V694'), t(794, 651, d['no'], 33, a='start'),
        node(524, 706, 471, 121, d['undo'], RED, 39),
    ]
    matrix = [t(60, 97, d['total'], 46, K, 700, 'start'),
              t(1540, 95, d['sample'], 35, M, 500, 'end'),
              t(1335, 182, d['passed'], 35, K, 700)]
    for j in range(5):
        matrix.append(t(363+166*j, 182, d['run'].format(n=j+1), 33, K, 700))
    for i, scores in enumerate(('11111', '11111', '11111', '11011', '00000')):
        y = 221+i*102
        matrix.append(t(150, y+54, d['row'].format(n=i+1), 35, K, 700))
        for j, passed in enumerate(scores):
            ok = passed == '1'
            matrix.append(node(290+166*j, y, 146, 82, d['ok' if ok else 'fail'],
                               L if ok else RED, 34))
        matrix.append(t(1224, y+54, f"{scores.count('1')}/5", 36, K, 700))
        if i >= 3:
            matrix.append(t(1418, y+53, d['once' if i == 3 else 'every'], 32))
    matrix.extend([line('M60 756H1540'), t(800, 837, d['note'], 37, K, 700)])
    return {'eval-loop': loop, 'pass-matrix': matrix}
