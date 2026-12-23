from build import BLUE, K, L, M, W, YEL, arr, box, line, node, t


def figures(d):
    loading = [t(56, 105, d['loading'], 48, K, 700, 'start'),
               t(1544, 103, d['task'], 34, M, 500, 'end')]
    for i, (key, color) in enumerate((('index', YEL), ('match', BLUE),
                                       ('read', YEL), ('work', BLUE))):
        x = 56 + 387*i
        loading.append(node(x, 185, 327, 180, d[key], color, 36, 30))
        if i < 3:
            loading.append(arr(f'M{x+329} 275H{x+375}'))
    for y, status, name, detail in ((460, 'in', 'used', 'note'), (667, 'out', 'other', 'skip')):
        loading.extend([
            box(56, y, 1488, 161, W, M, '12 10' if status == 'out' else ''),
            t(259, y+94, d[status], 38, K, 700), line(f'M462 {y+26}v109', L),
            t(510, y+66, d[name], 36, K, 700, 'start'),
            t(510, y+121, d[detail], 33, M, 500, 'start'),
        ])

    rules = [
        t(800, 94, d['rule'], 49, K, 700),
        node(78, 159, 698, 126, d['hard'], W, 39),
        arr('M778 222H858'), t(817, 199, d['no'], 34),
        node(870, 159, 665, 126, d['always'], W, 36),
        arr('M303 287V549'), t(336, 436, d['yes'], 35, a='start'),
        arr('M947 287V549'), t(981, 436, d['yes'], 35, a='start'),
        arr('M1345 287V549'), t(1379, 436, d['no'], 35, a='start'),
    ]
    for cx, key, example in ((303, 'harness', 'limit'), (800, 'prompt', 'language'),
                              (1300, 'skill', 'voice')):
        rules.extend([node(cx-228, 561, 456, 159, d[key], YEL, 40, 32),
                      t(cx, 804, d[example], 31, M)])
    return {'skill-loading': loading, 'where-rule-goes': rules}
