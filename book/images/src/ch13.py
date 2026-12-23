from build import BLUE, K, L, M, W, YEL, arr, box, line, node, t


def figures(d):
    deps = [
        t(60, 96, d['title'], 45, K, 700, 'start'),
        t(1540, 94, d['legend'], 32, M, 500, 'end'),
        node(60, 183, 215, 147, d['brief'], W, 40), arr('M277 257H343'),
        node(355, 183, 215, 147, d['story'], W, 40), arr('M572 257H638'),
        node(650, 183, 360, 147, d['script'], W, 39, 31), arr('M1012 257H1078'),
        node(1090, 183, 450, 147, d['input'], W, 39, 30),
        node(294, 427, 569, 251, d['bible'], YEL, 43, 31),
        arr('M762 425V342'), arr('M865 468H1158V342'),
        arr('M865 605H1078'), arr('M1420 332V499'),
        t(976, 577, d['build'], 30),
        box(1090, 511, 450, 181, W, K), t(1315, 578, d['board'], 39, K, 700),
        box(1155, 602, 320, 67, L), t(1315, 648, d['stale'], 34, K, 700),
        line('M60 752H1540'), t(800, 830, d['example'], 34),
    ]
    rebuild = [
        t(60, 105, d['rebuild'], 48, K, 700, 'start'),
        box(60, 199, 504, 241, BLUE),
        t(312, 273, d['shots'], 39, W, 700), t(312, 338, d['describe'], 31, W),
        t(312, 391, d['refs'], 31, W),
        node(60, 550, 504, 215, d['look']+'\n'+d['new'], W, 38, 34),
        arr('M566 320H640'), arr('M566 657H640'),
        box(652, 250, 388, 474, YEL), t(846, 353, d['program'], 40, K, 700),
        t(846, 433, d['join'], 32), t(846, 492, d['proof'], 31),
        line('M690 552H1002', K, 3), t(846, 630, d['zero'], 30, K, 700),
        arr('M1042 487H1116'), box(1128, 321, 420, 332, W, K),
        t(1338, 419, d['board'], 39, K, 700), t(1338, 505, d['updated'], 31),
        t(1338, 568, d['same'], 30, M),
    ]
    return {'dependencies': deps, 'reassemble': rebuild}
