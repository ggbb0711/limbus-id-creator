import React from 'react'
import { render, screen } from '@testing-library/react'
import { CardLayout } from 'features/cardCreator/constants'
import { TraitTagValue } from 'features/cardCreator/types/IIdInfo'
import IdHeader from './IdHeader'

const traits: TraitTagValue[] = [{ value: 'Trait A', crossed: false }, { value: 'Trait B', crossed: true }]

const renderHeader = (cardLayout?: CardLayout, headerTraits: TraitTagValue[] = traits) => render(
    <IdHeader title="Id Title" name="Id Name" sinnerColor="#000" rarity="/Images/rarity/IDNumber3.webp" traits={headerTraits} cardLayout={cardLayout}/>
)

const isBefore = (first: HTMLElement, second: HTMLElement) =>
    Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('IdHeader', () => {
    it.each<[string, CardLayout | undefined]>([
        ['defaults to horizontal', undefined],
        ['horizontal', 'Horizontal'],
    ])('places traits before the name and rarity after the name (%s)', (_, cardLayout) => {
        renderHeader(cardLayout)
        const name = screen.getByText('Id Name')
        expect(isBefore(screen.getByText('Id Title'), screen.getByText('Trait A'))).toBe(true)
        expect(isBefore(screen.getByText('Trait B'), name)).toBe(true)
        expect(isBefore(name, screen.getByRole('img', { name: 'Rarity 3' }))).toBe(true)
    })

    it('places rarity before the name and traits after the name in vertical layout', () => {
        renderHeader('Vertical')
        const name = screen.getByText('Id Name')
        expect(isBefore(screen.getByRole('img', { name: 'Rarity 3' }), name)).toBe(true)
        expect(isBefore(name, screen.getByText('Trait A'))).toBe(true)
        expect(isBefore(screen.getByText('Trait A'), screen.getByText('Trait B'))).toBe(true)
    })

    it.each<CardLayout>(['Horizontal', 'Vertical'])('renders each trait and the rarity once in %s layout', (cardLayout) => {
        renderHeader(cardLayout)
        expect(screen.getAllByText('Trait A')).toHaveLength(1)
        expect(screen.getAllByRole('img', { name: 'Rarity 3' })).toHaveLength(1)
    })

    it.each<CardLayout>(['Horizontal', 'Vertical'])('renders no trait badges when there are no traits in %s layout', (cardLayout) => {
        renderHeader(cardLayout, [])
        expect(screen.queryByText('Trait A')).toBeNull()
        expect(screen.getByRole('img', { name: 'Rarity 3' })).toBeInTheDocument()
    })
})
