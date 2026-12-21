'use client'
import React, { ReactElement, memo, useMemo } from "react";
import { CoinEffect, MAX_DRAWN_COINS, getCoinEffects } from "features/cardCreator/utils/card/getCoinEffect";
import { assetPaths } from "features/cardCreator/utils/card/assetPaths";
import { useStatusEffectData } from "features/cardCreator/contexts/StatusEffectContext";
import { customCoinIdAt } from "features/cardCreator/utils/keywords/statusEffectIds";
import { staticImageUrl } from "utils/image/staticImageUrl";

function Coin({ effect }: { effect: CoinEffect }): ReactElement {
    switch (effect.type) {
        case "unbreakable":
            return <img src={staticImageUrl(assetPaths.coin.unbreakable)} alt="Unbreakable coin" />
        case "excision":
            return <img src={staticImageUrl(assetPaths.coin.excision)} alt="Excision coin" />
        case "custom":
            return effect.imageSrc
                ? <img className="custom-coin-icon" src={staticImageUrl(effect.imageSrc)} alt={`${effect.name} coin`} />
                : <span className="custom-coin-fallback" style={{ color: effect.color }} title={effect.name}>{effect.name[0] ?? "?"}</span>
        default:
            return <img src={staticImageUrl(assetPaths.coin.normal)} alt="Coin" />
    }
}

const CoinRow = memo(function CoinRow({ coinNo, skillEffect }: { coinNo: number, skillEffect: string }): ReactElement {
    const { render, get } = useStatusEffectData()
    const coins = useMemo(() => getCoinEffects(render(skillEffect), coinNo, coin => {
        const info = get(customCoinIdAt(skillEffect, coin) ?? "")?.info
        return info ? { type: "custom", name: info.name, color: info.color, imageSrc: info.image } : null
    }), [skillEffect, coinNo, render, get])
    return <div className="coin-container">
        {coins.map((effect, i) => <Coin key={i} effect={effect} />)}
        {coinNo > MAX_DRAWN_COINS ? `x ${coinNo}` : ""}
    </div>
})

export default CoinRow
