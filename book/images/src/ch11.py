from build import K, L, M, RED, W, YEL, arr, box, line, node, t


def figures(d):
    retry = [t(60, 96, d['backoff'], 50, K, 700, 'start'),
             t(1540, 94, d['safe'], 37, K, 500, 'end')]
    # Distances show the order of the delays. The labels give the actual waits.
    xs = (60, 447, 850, 1300)
    for i, x in enumerate(xs):
        label = d['retry'].format(n=i) if i else d['first']
        retry.append(node(x, 174, 240, 156, label, YEL if i else W, 34, 33))
        if i:
            left = xs[i-1]+240
            wait = d['wait'].format(n=(2, 5, 15)[i-1])
            retry.extend([arr(f'M{left+2} 252H{x-12}'), t((left+x)/2, 222, wait, 31)])
    retry.extend([
        t(60, 415, d['jitter'], 33, M, 500, 'start'),
        arr('M1420 332V506H1262'), node(350, 445, 900, 122, d['cap'], RED, 40),
        arr('M460 569V671'), arr('M1140 569V671'),
        t(800, 648, d['or'], 35, M),
        node(60, 683, 698, 158, d['stop'], W, 38, 32),
        node(842, 683, 698, 158, d['fallback'], YEL, 38, 32),
    ])

    cost = [
        t(61, 86, d['cost'], 44, K, 700, 'start'),
        t(1538, 84, d['condition'], 32, M, 500, 'end'),
        line('M145 137V727H1504', K, 4), t(1470, 790, d['turns'], 36),
        t(105, 740, '0', 34), t(103, 199, '30', 37, K, 700),
        t(103, 307, '24', 37, K, 700), t(103, 379, '20', 34, M),
        line('M145 367H953', L, 3, '8 9'),
        t(175, 421, d['estimate'], 33, M, 500, 'start'),
        t(175, 512, d['growth'], 34, K, 700, 'start'),
        line('M145 187H1173', K, 5), line('M145 295H1173', M, 4, '15 11'),
        line('M145 727Q640 727 1135 187', K, 9),
        box(1116, 168, 38, 38, RED, r=5), box(1012, 276, 38, 38, YEL, K, r=19, sw=3),
        node(1184, 129, 356, 116, d['budget'], RED, 36, 32),
        node(1184, 267, 356, 116, d['warn'], YEL, 36, 30),
        t(145, 829, d['example'], 35, M, 700, 'start'),
    ]
    return {'retry-backoff': retry, 'cost-growth': cost}
