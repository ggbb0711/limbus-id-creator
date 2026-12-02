import { render, screen } from '@testing-library/react'
import PrivacyPolicyPage from './PrivacyPolicyPage'

describe('PrivacyPolicyPage', () => {
    it('discloses Purify Digital as an advertising partner', () => {
        render(<PrivacyPolicyPage/>)
        expect(screen.getByText(/Purify Digital .* placing advertising on the Site/)).toBeInTheDocument()
        expect(screen.getByText('Purify Digital and its advertising partners: advertising')).toBeInTheDocument()
    })
})
