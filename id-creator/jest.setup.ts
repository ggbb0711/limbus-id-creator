import '@testing-library/jest-dom'

Object.defineProperty(window, 'matchMedia',{
    writable: true,
    value: (query:string)=>({
        matches: false, 
        media: query,
        onchange: null,
        addEventListener: ()=>{},
        removeEventListener: ()=>{},
        addListener: ()=>{},
        removeListener: ()=>{},
        dispatchEvent:()=>false
    })
})
if (typeof globalThis.structuredClone !== 'function') {
    const { serialize, deserialize } = jest.requireActual<typeof import('v8')>('v8')
    globalThis.structuredClone = <T,>(value: T): T => deserialize(serialize(value))
}
if (!globalThis.crypto.subtle) {
    Object.defineProperty(globalThis.crypto, 'subtle', { value: jest.requireActual<typeof import('crypto')>('crypto').webcrypto.subtle })
}
if (typeof Blob.prototype.arrayBuffer !== 'function') {
    Blob.prototype.arrayBuffer = function (this: Blob) {
        return new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result as ArrayBuffer)
            reader.onerror = () => reject(reader.error)
            reader.readAsArrayBuffer(this)
        })
    }
}
if (typeof globalThis.TextEncoder !== 'function') {
    const { TextEncoder, TextDecoder } = jest.requireActual<typeof import('util')>('util')
    Object.assign(globalThis, { TextEncoder, TextDecoder })
}
