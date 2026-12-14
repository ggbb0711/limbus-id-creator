import React, { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { SplashTransform } from './SinnerSplashArtRepositionInput'
import SplashArtTransformFields from './SplashArtTransformFields'

const start: SplashTransform = { scale: 1.5, translation: { x: 10, y: -20 } }

function setup(initial = start) {
    const onChange = jest.fn()
    function Harness() {
        const [value, setValue] = useState(initial)
        return <SplashArtTransformFields scale={value.scale} translation={value.translation}
            onChange={next => { onChange(next); setValue(next) }}/>
    }
    render(<Harness/>)
    return onChange
}

const field = (name: string) => screen.getByRole('textbox', { name })

describe('SplashArtTransformFields', () => {
    it.each([
        ['Splash art X', { scale: 1.5, translation: { x: 42, y: -20 } }],
        ['Splash art Y', { scale: 1.5, translation: { x: 10, y: 42 } }],
    ])('updates only %s when typed', (name, expected) => {
        const onChange = setup()
        fireEvent.change(field(name), { target: { value: '42' } })
        expect(onChange).toHaveBeenLastCalledWith(expected)
    })

    it.each([
        ['0', 0.05],
        ['10', 3],
        ['2.25', 2.25],
    ])('keeps the scale %s within its range', (typed, expected) => {
        const onChange = setup()
        fireEvent.change(field('Splash art scale'), { target: { value: typed } })
        fireEvent.blur(field('Splash art scale'))
        expect(onChange).toHaveBeenLastCalledWith({ scale: expected, translation: start.translation })
        expect(field('Splash art scale')).toHaveValue(String(expected))
    })

    it.each(['-', '', 'abc', '1e'])('ignores the unfinished value %p and restores the field on blur', typed => {
        const onChange = setup()
        fireEvent.change(field('Splash art X'), { target: { value: typed } })
        expect(field('Splash art X')).toHaveValue(typed)
        expect(onChange).not.toHaveBeenCalled()

        fireEvent.blur(field('Splash art X'))
        expect(field('Splash art X')).toHaveValue('10')
    })

    it('resets position and scale to the defaults', () => {
        const onChange = setup()
        fireEvent.click(screen.getByRole('button', { name: 'Reset splash art position and scale' }))
        expect(onChange).toHaveBeenLastCalledWith({ scale: 1, translation: { x: 0, y: 0 } })
        expect(field('Splash art scale')).toHaveValue('1')
    })
})
