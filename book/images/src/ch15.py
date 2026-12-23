from build import K, L, M, PUR, RED, W, YEL, box, line, t


def figures(d):
    page = [t(60, 93, d['title'], 50, K, 700, 'start')]
    colors = (YEL, YEL, RED, PUR, YEL, YEL, YEL)
    for i, (question, terms, color) in enumerate(zip(d['questions'].split('|'),
                                                     d['terms'].split('|'), colors)):
        y = 139+i*104
        page.extend([
            box(60, y, 1480, 87, W, L, sw=2), box(60, y, 87, 87, color, sw=2),
            t(104, y+58, str(i+1), 40, K if color == YEL else W, 700),
            t(188, y+58, question, 40, K, 700, 'start'),
            line(f'M650 {y+16}v55', L, 3), t(696, y+56, terms, 36, M, 500, 'start'),
        ])
    return {'one-page': page}
