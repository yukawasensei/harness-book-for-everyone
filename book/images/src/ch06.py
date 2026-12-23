from build import BLUE, K, PUR, RED, YEL, arr, line, node, t


def figures(d):
    risk = [
        node(114, 57, 560, 111, d['tool'], BLUE, 40),
        arr('M394 170V253'), node(114, 265, 560, 130, d['in'], size=42),
        arr('M676 330H879'), t(777, 303, d['no']),
        node(891, 247, 608, 166, d['deny'], RED, 40, 35),
        arr('M394 397V504'), t(453, 468, d['yes']),
        node(114, 516, 560, 130, d['risk'], size=37),
        arr('M676 581H879'), t(777, 554, d['yes']),
        node(891, 498, 608, 166, d['allow'], YEL, 41, 35),
        arr('M394 648V720'), t(453, 700, d['no']),
        node(114, 732, 560, 135, d['ask'], PUR, 39),
    ]
    flow = [
        node(60, 53, 366, 148, d['request'], BLUE, 36),
        arr('M428 127H510'), node(522, 53, 350, 148, d['pause'], YEL),
        arr('M874 127H956'), node(968, 53, 572, 148, d['card'], PUR, 40, 31),
        line('M1254 203V265H270', K, 5), line('M1254 265H1320', K, 5),
    ]
    for x, key in ((270, 'approve'), (800, 'denyAction'), (1320, 'late')):
        flow.extend([arr(f'M{x} 265V326'),
                     node(x-181, 338, 362, 94, d[key], YEL if key == 'late' else PUR, 36)])
    flow.extend([
        arr('M201 434V556'), t(225, 509, d['same'], 32, K, 500, 'start'),
        node(58, 568, 412, 105, d['run'], YEL, 35),
        arr('M451 385H517V798H482'), t(492, 725, d['diff'], 32, K, 500, 'end'),
        node(58, 752, 412, 92, d['again'], RED, 35),
        arr('M800 434V556'), node(574, 568, 452, 105, d['reject'], RED, 33),
        arr('M800 675V740'), node(574, 752, 452, 92, d['retry'], BLUE, 36),
        arr('M1320 434V556'), node(1100, 568, 440, 105, d['timeout'], RED, 35),
    ])
    return {'risk-decision': risk, 'approval-flow': flow}
