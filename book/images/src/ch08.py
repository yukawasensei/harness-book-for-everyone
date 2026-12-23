from build import BLUE, K, M, PUR, RED, YEL, arr, line, node, t


def figures(d):
    # Different circumstances, not four guaranteed chances to undo one action.
    path = [
        node(50, 57, 485, 128, d['mail'], size=34), arr('M537 121H612'),
        node(624, 57, 371, 128, d['context'], YEL, 34), arr('M997 121H1072'),
        node(1084, 57, 466, 128, d['model'], BLUE, 39),
    ]
    for i, (key, color) in enumerate((('boundary', YEL), ('approval', PUR),
                                       ('brake', RED), ('evidence', YEL))):
        y = 241 + i*157
        path.extend([
            line(f'M50 {y-22}H1550'),
            node(50, y, 338, 112, d[key], color, 36),
            t(635, y+70, d[key+'When'], 33, M),
            arr(f'M860 {y+56}H934'),
            t(970, y+70, d[key+'How'], 32, K, 500, 'start'),
        ])
    principles = [
        node(55, 62, 290, 110, d['reply'], BLUE, 40), arr('M347 117H443'),
        node(455, 62, 323, 110, d['call'], size=34),
        arr('M780 117H884'), t(833, 94, d['no'], 32),
        node(896, 44, 356, 146, d['verify'], YEL, 36),
        arr('M1254 117H1309'), node(1321, 62, 232, 110, d['end'], BLUE, 31),
        arr('M616 174V258'), t(667, 231, d['yes'], 33),
        node(455, 270, 323, 136, d['check'], YEL, 36),
        arr('M780 338H884'), node(896, 270, 356, 136, d['ask'], PUR, 35, 31),
        arr('M1254 338H1309'), node(1321, 283, 232, 110, d['tool'], YEL, 37),
        arr('M1437 395V564H1264'), node(896, 509, 356, 110, d['write'], YEL, 34),
        arr('M894 564H790'), node(455, 509, 323, 110, d['turn'], YEL, 38),
        arr('M453 564H200V184'), t(323, 540, d['go'], 33),
        line('M616 621V708M1496 395V708', M, 4, '10 10'),
        node(55, 710, 1498, 84, d['stop']+'   /   '+d['stopHow'], RED, 35),
        t(800, 863, d['trace'], 33, K, 500),
    ]
    return {'injection-path': path, 'four-principles': principles}
