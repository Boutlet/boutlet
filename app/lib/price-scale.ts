export const getPriceScale = (base: string, quote: string, priceScale = 100) => {
  // JPY 마켓
  if (quote === 'JPY') {
    switch (base) {
      case 'BTC':
      case 'ETH':
      case 'BNB':
        return 10;
      case 'SOL':
      case 'LTC':
        return 100;
      case 'CYBER':
        return 1000;
      case 'DOGE':
      case 'XRP':
      case 'ADA':
      case 'LINK':
      case 'AVAX':
      case 'QTUM':
      case 'XLM':
      case 'DOT':
      case 'ARB':
      case 'OP':
      case 'TRX':
      case 'RENDER':
      case 'BAT':
      case 'MANA':
      case 'DAI':
      case 'APE':
      case 'ASTR':
        return 10000;
      case 'SKY':
        return 100000;
    }
  }

  // 공통
  switch (base) {
    case 'BTC':
    case 'ETH':
    case 'USDT':
    case 'USDC':
    case 'XRP':
    case 'DOGE':
    case 'ADA':
    case 'LINK':
    case 'SUI':
    case 'XLM':
    case 'AVAX':
    case 'HBAR':
    case 'CRO':
    case 'ENA':
    case 'WLFI':
    case 'ONDO':
    case 'ARB':
    case 'IP':
    case 'WLD':
    case 'SEI':
    case 'TRUMP':
    case 'TIA':
    case 'PYTH':
    case 'VIRTUAL':
    case 'W':
    case 'AXL':
    case 'KAITO':
    case 'PROVE':
    case 'OMNI':
    case 'ARKM':
    case 'SOON':
    case 'FLOCK':
    case 'PROMPT':
    case 'TRX':
    case 'DOT':
    case 'UNI':
    case 'MNT':
    case 'ETC':
    case 'NEAR':
    case 'POL':
    case 'RENDER':
    case 'INJ':
    case 'OP':
    case 'AERO':
    case 'GRT':
    case 'KAIA':
    case 'ENS':
    case 'SYRUP':
    case 'QTUM':
    case 'SAHARA':
    case 'DRIFT':
    case 'UXLINK':
    case 'NXPC':
    case 'RED':
    case 'VANA':
    case 'PUNDIX':
    case 'APT':
    case 'ALGO':
    case 'JUP':
    case 'STX':
    case 'PENDLE':
    case 'A':
    case 'SAND':
    case 'MANA':
    case 'MOVE':
    case 'BERA':
    case 'CTC':
    case 'PLUME':
    case 'MOODENG':
    case 'ERA':
    case 'API3':
    case 'SONIC':
    case 'H':
    case 'USD1':
    case 'ATOM':
    case 'FIL':
    case 'RAY':
    case 'NEO':
    case 'LPT':
    case 'AKT':
    case 'OM':
    case 'CELO':
    case 'LAYER':
    case 'ME':
    case 'AI16Z':
    case 'CYBER':
    case 'IMX':
    case 'IOTA':
    case 'JTO':
    case 'FLOW':
    case 'BSV':
    case 'ZRO':
    case 'AXS':
    case 'MOCA':
    case 'ZRX':
    case 'GAS':
    case 'BLUR':
    case 'ZETA':
    case 'COW':
    case 'WAVES':
    case 'POLYX':
    case 'CARV':
    case 'ARK':
    case 'TAIKO':
    case 'WAL':
    case 'TON':
    case 'OPEN':
    case 'ZKC':
      switch (quote) {
        case 'KRW':
          // 소수점 0자리
          return 100;
        case 'USD':
        default:
          return priceScale;
      }
    case 'PENGU':
    case 'AGI':
    case 'SOPH':
    case 'RVN':
    case 'ALT':
    case 'GMT':
    case 'ANIME':
    case 'ORBS':
    case 'ATH':
      switch (quote) {
        case 'KRW':
          // 소수점 1자리
          return 1000;
        case 'USD':
        default:
          return priceScale;
      }
    case 'IQ':
    case 'CAMP':
    case 'VET':
    case 'BLAST':
    case 'BIGTIME':
    case 'SPK':
    case 'PUMP':
      switch (quote) {
        case 'KRW':
          // 소수점 2자리
          return 10000;
        case 'USD':
        default:
          return priceScale;
      }
    case 'MEW':
    case 'SHIB':
      switch (quote) {
        case 'KRW':
          // 소수점 3자리
          return 100000;
        case 'USD':
        default:
          return priceScale;
      }
    case 'BONK':
    case 'PEPE':
      switch (quote) {
        case 'KRW':
          // 소수점 4자리
          return 1000000;
        case 'USD':
        default:
          return priceScale;
      }
    // * Custom
    case 'LINEA':
      switch (quote) {
        case 'KRW':
          return 1000;
        case 'USD':
        default:
          return 100000;
      }
    case 'AVNT':
      switch (quote) {
        case 'KRW':
          return 10000;
        case 'USD':
        default:
          return 1000000;
      }
    case 'BARD':
      switch (quote) {
        case 'KRW':
          return 100;
        case 'USD':
        default:
          return 1000000;
      }
    case '0G':
      switch (quote) {
        case 'KRW':
          return 100;
        case 'USD':
        default:
          return 10000;
      }
    case 'XPL':
      switch (quote) {
        case 'KRW':
          return 100;
        case 'USD':
        default:
          return 100000;
      }
    case 'FF':
      switch (quote) {
        case 'KRW':
          return 100;
        case 'USD':
        default:
          return 100000;
      }
    case 'MIRA':
      switch (quote) {
        case 'KRW':
          return 100;
        case 'USD':
        default:
          return 10000;
      }
    case 'XAN':
      switch (quote) {
        case 'KRW':
          return 1000;
        case 'USD':
        default:
          return 100000;
      }
    default:
      return priceScale;
  }
};
