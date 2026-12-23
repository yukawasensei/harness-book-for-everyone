from build import K, L, M, W, YEL, arr, box, line, node, t


def figures(d):
    growth = [
        t(65, 77, d['usage'], 43, K, 700, 'start'),
        t(1535, 77, d['limit'], 38, K, 700, 'end'),
        '<defs><pattern id="hatch" width="18" height="18" patternUnits="userSpaceOnUse">'
        + line('M0 18L18 0', L, 2) + '</pattern></defs>',
        box(65, 110, 1470, 96, 'url(#hatch)', 'none', r=0),
        line('M65 110H1535', K, 5), line('M65 206H1535', M, 3, '12 9'),
        box(560, 122, 480, 72), t(800, 171, d['reserve'], 36, K, 700),
    ]
    # Each stack retains its fixed base, even immediately after compaction.
    for i, (cx, top) in enumerate(((197, 521), (454, 439), (711, 342),
                                  (968, 232), (1403, 470)), 1):
        growth.extend([
            box(cx-94, top, 188, 592-top, L, r=4, sw=0),
            box(cx-94, 599, 188, 106, YEL, r=4, sw=0),
            t(cx, 762, f"{d['turn']} {i}", 37, K, 700),
        ])
    growth.extend([
        line('M65 706H1535', K, 4),
        t(1348, 284, d['compact'], 38, K, 700),
        t(1348, 335, d['summary'], 33, M),
        arr('M1074 256L1283 455'),
        box(72, 814, 51, 42, YEL, r=4), t(148, 848, d['base'], 34, K, 500, 'start'),
        box(793, 814, 51, 42, L, r=4), t(869, 848, d['history'], 34, K, 500, 'start'),
    ])

    fixes = [t(382, 89, d['before'], 46, K, 700), t(1150, 89, d['after'], 46, K, 700)]
    for i, (before, after) in enumerate((('all', 'fetch'), ('chat', 'save'),
                                         ('long', 'short'), ('full', 'space'))):
        y = 137 + i*184
        fixes.extend([node(60, y, 645, 151, d[before], W, 34),
                      arr(f'M707 {y+76}H772'), node(784, y, 756, 151, d[after], YEL, 38, 32)])
    return {'context-growth': growth, 'four-fixes': fixes}
