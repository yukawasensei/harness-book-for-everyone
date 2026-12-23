from build import BLUE, K, L, M, RED, W, YEL, arr, box, line, node, t


def figures(d):
    evidence = [t(800, 95, d['goal'], 46, K, 700)]
    for x, key, color in ((50, 'claim', BLUE), (557, 'trace', YEL), (1064, 'verify', YEL)):
        evidence.extend([box(x, 162, 486, 656, W, L, sw=3),
                         node(x, 162, 486, 115, d[key], color, 43)])
    evidence.extend([
        t(293, 453, d['quote'], 48, K, 700), t(293, 537, d['done'], 48, K, 700),
        line('M90 681H496'), t(293, 766, d['word'], 34, M),
        t(800, 367, d['t18'], 40, K, 700), t(800, 425, d['error'], 35),
        arr('M800 460V512'), t(800, 578, d['t19'], 40, K, 700),
        t(800, 636, d['skip'], 35), line('M597 681H1003'), t(800, 766, d['cause'], 36),
        t(1307, 395, d['count'], 75, K, 700),
        t(1307, 660, d['miss'], 39, K, 700),
        node(1100, 698, 414, 92, d['fail'], RED, 39),
    ])
    for i in range(8):
        x = 1107 + i*52
        if i == 3:
            evidence.append(box(x, 447, 36, 113, 'none', RED, '8 7'))
        else:
            evidence.append(box(x, 447, 36, 113, YEL, r=8))
    evidence.extend([t(1125, 603, d['year'], 30, M), t(1281, 540, d['zero'], 30, K, 700),
                     t(1281, 603, d['missingYear'], 30, K, 700), t(1489, 603, d['lastYear'], 30, M)])
    loop = [
        node(56, 90, 321, 122, d['submit'], BLUE, 36), arr('M379 151H457'),
        node(469, 73, 349, 156, d['check'], YEL), arr('M820 151H898'),
        node(910, 90, 311, 122, d['pass'], size=34),
        arr('M1223 151H1318'), t(1270, 125, d['yes'], 33),
        node(1330, 90, 225, 122, d['exit'], BLUE, 31),
        arr('M1066 214V377'), t(1123, 306, d['no'], 33),
        node(849, 389, 441, 122, d['limit'], size=36),
        arr('M1066 513V667'), t(1123, 606, d['yes'], 33),
        node(849, 679, 441, 138, d['stop'], RED, 35),
        arr('M847 450H662'), t(757, 422, d['no'], 33),
        node(97, 377, 553, 146, d['report'], YEL, 39, 34),
        arr('M373 525V667'), node(97, 679, 553, 138, d['retry'], BLUE, 39, 34),
        arr('M95 748H40V293H644V241'),
    ]
    return {'claim-vs-evidence': evidence, 'verify-loop': loop}
