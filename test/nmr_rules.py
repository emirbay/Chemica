"""Independent implementation of the documented 0.8.2 confidence bands."""


def expected(signal, result):
    depth, count, sd = signal['level'], signal['observations'], signal['std']
    if sd is not None and sd > 5:
        return 'low'
    tight = sd is not None and sd <= 2
    if signal['saturated']:
        evidence = signal['structures']
        if evidence is None:
            evidence = count // len(signal['atoms'])
        high = tight and evidence >= 3
    elif depth == 2:
        return 'low'
    elif depth == 3:
        return 'medium' if count >= 10 and tight else 'low'
    else:
        high = tight and count >= {4: 10, 5: 3}[depth]
    if result['hasFormalCharge'] or result['ambiguousStereo']:
        return 'medium'
    return 'high' if high else 'medium'
