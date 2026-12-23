"""The approved plates use fixed baselines, including the notes in each exit."""
from build import BLUE, K, L, M, PUR, RED, W, YEL, arr, box, line, t


def figures(d):
    stops = [
        box(50, 50, 1070, 810, 'none', M, '14 12'),
        t(85, 112, d['run'], 38, K, 700, 'start'),
        box(100, 200, 350, 140, BLUE),
        t(275, 262, d['model'], 42, W, 700), t(275, 312, d['next'], 32, W, 400),
        box(600, 200, 400, 140, W, K),
        t(800, 262, d['call'], 42, K, 700), t(800, 312, d['use'], 32, M, 400),
        box(600, 520, 400, 190, YEL), t(800, 582, d['exec'], 40, K, 700),
        box(625, 612, 350, 70, RED), t(800, 660, d['timeout'], 34, W, 700),
        box(100, 520, 350, 190, YEL), t(275, 582, d['count'], 42, K, 700),
        box(130, 612, 290, 70, RED), t(275, 660, d['max'], 34, W, 700),
        arr('M452 270H590'), arr('M800 342V510'), t(825, 440, d['yes'], a='start'),
        arr('M598 615H462'), t(528, 590, d['result'], 34), t(528, 665, d['error'], 32),
        arr('M275 518V352'), t(300, 440, d['more'], 34, a='start'),
        t(1365, 112, d['exit'], 36, K, 700),
    ]
    for y, key, note, color in ((200, 'normal', 'decide', BLUE), (365, 'limit', 'any', RED),
                                (530, 'human', 'press', PUR), (695, 'reached', 'check', RED)):
        stops.extend([box(1200, y, 330, 140, color), t(1365, y+62, d[key], 36, W, 700),
                      t(1365, y+110, d[note], 30, W, 400)])
    stops.extend([
        arr('M1002 270H1190'), t(1060, 248, d['none'], 32),
        arr('M1120 435H1190'), arr('M1120 600H1190'),
        arr('M275 712V785H1190'), t(300, 765, d['hit'], 34, a='start'),
    ])

    def lane(y, title, first, second):
        return [t(60, y+48, d[title], 44, K, 700, 'start'),
                t(60, y+98, d[first], 32, M, 400, 'start'),
                t(60, y+142, d[second], 32, M, 400, 'start')]

    def turns(y, good=12):
        return ([box(470+i*50, y, 36, 80, BLUE if i < good else L) for i in range(12)]
                + [box(470+i*50, y, 36, 80, 'none', L, '8 7', sw=3) for i in range(12, 16)])

    timeline = [
        line('M60 300H1540', L, 2), line('M60 580H1540', L, 2),
        *lane(80, 'spin', 'fast', 'stuck'), *turns(110),
        *lane(360, 'wait', 'one', 'endless'),
        box(470, 390, 586, 80, YEL), t(763, 444, d['disk']),
        box(1070, 390, 186, 80, 'none', L, '8 7', sw=3),
        *lane(640, 'drift', 'normalTime', 'noticed'), *turns(670, good=6),
        t(470, 796, d['good'], 30, a='start'), t(770, 796, d['bad'], 30, a='start'),
    ]
    for y, key, note, color in ((80, 'turns', 'stop', RED), (360, 'time', 'enough', RED),
                                (640, 'abort', 'cancel', PUR)):
        timeline.extend([line(f'M1063 {y}V{y+140}', color, 12),
                         t(1300, y+68, d[key], 44, K, 700, 'start'),
                         t(1300, y+116, d[note], 32, M, 500, 'start')])
    timeline.extend([arr('M470 850H1540'), t(60, 862, d['timeline'], 34, a='start')])
    return {'stop-conditions': stops, 'three-failures': timeline}
