from build import BLUE, K, L, PUR, RED, W, YEL, arr, line, node, t


def figures(d):
    user, model, harness, folder = 160, 536, 1040, 1430
    b = []
    for x, key, color in zip((user, model, harness, folder),
                             ('user', 'model', 'harness', 'folder'), (PUR, BLUE, YEL, W)):
        b.extend([node(x-110, 35, 220, 84, d[key], color, 39),
                  line(f'M{x} 122V874', L, 4, '10 9')])
    # A request can cross a lifeline without terminating there.
    messages = [
        (user, harness, 'ask'), (harness, model, 'send'), (model, harness, 'bad'),
        (harness, model, 'why'), (model, harness, 'retry'), (harness, folder, 'run'),
        (folder, harness, 'count'), (harness, model, 'result'), (model, harness, 'answer'),
        (harness, user, 'show'),
    ]
    for i, (start, end, key) in enumerate(messages):
        y = 186 + i*66 + (72 if i >= 3 else 0)
        direction = 1 if end > start else -1
        x = 786 if {start, end} == {user, harness} else (start + end)/2
        b.extend([arr(f'M{start} {y}H{end-direction*7}'), t(x, y-16, d[key], 33, K, 500)])
    b.append(node(harness-185, 334, 370, 60, d['reject'], RED, 33))
    return {'tool-call': b}
