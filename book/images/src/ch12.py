from build import K, M, PUR, RED, W, YEL, arr, line, node, t


def figures(d):
    pipeline = [t(60, 97, d['title'], 47, K, 700, 'start'),
                t(1540, 95, d['subtitle'], 33, M, 500, 'end')]
    for i, (stage, item) in enumerate(zip(d['stage'].split('|'), d['item'].split('|'))):
        x = 60 + i*309
        pipeline.extend([
            node(x, 185, 244, 158, stage+'\n'+item, W, 39, 30),
            arr(f'M{x+122} 345V409'), node(x, 421, 244, 85, d['accept'], PUR, 34),
        ])
        if i < 4:
            pipeline.append(arr(f'M{x+246} 264H{x+297}'))
    pipeline.extend([t(800, 595, d['handoff'], 32, K), line('M60 646H1540')])
    for i, (key, color) in enumerate((('access', YEL), ('stop', RED),
                                       ('ask', PUR), ('check', YEL))):
        pipeline.append(node(60 + 376*i, 697, 352, 151, d[key], color, 39, 30))
    return {'pipeline': pipeline}
