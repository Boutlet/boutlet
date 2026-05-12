export const getDecimals = (base: string, quote: string, defaultDecimals = 2) => {
  // JPY 마켓
  if (quote === 'JPY') {
    switch (base) {
      case 'BTC':
      case 'ETH':
      case 'BNB':
        return 1;
      case 'SOL':
      case 'LTC':
        return 2;
      case 'CYBER':
        return 3;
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
        return 4;
      case 'SKY':
        return 5;
    }
  }

  // 공통
  switch (base) {
    case 'BTC':
    case 'ETH':
    case 'USDT':
    case 'USDC':
    case 'SOL':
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
          return 0;
        case 'USD':
        default:
          return defaultDecimals;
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
          return 1;
        case 'USD':
        default:
          return defaultDecimals;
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
          return 2;
        case 'USD':
        default:
          return defaultDecimals;
      }
    case 'MEW':
    case 'SHIB':
      switch (quote) {
        case 'KRW':
          // 소수점 3자리
          return 3;
        case 'USD':
        default:
          return defaultDecimals;
      }
    case 'BONK':
    case 'PEPE':
      switch (quote) {
        case 'KRW':
          // 소수점 4자리
          return 4;
        case 'USD':
        default:
          return defaultDecimals;
      }
    // * Custom
    case 'LINEA':
      switch (quote) {
        case 'KRW':
          return 2;
        case 'USD':
        default:
          return 5;
      }
    case 'AVNT':
      switch (quote) {
        case 'KRW':
          return 2;
        case 'USD':
        default:
          return 6;
      }
    case 'BARD':
      switch (quote) {
        case 'KRW':
          return 4;
        case 'USD':
        default:
          return 6;
      }
    case '0G':
      switch (quote) {
        case 'KRW':
          return 2;
        case 'USD':
        default:
          return 4;
      }
    case 'XPL':
      switch (quote) {
        case 'KRW':
          return 3;
        case 'USD':
        default:
          return 5;
      }
    case 'FF':
      switch (quote) {
        case 'KRW':
          return 3;
        case 'USD':
        default:
          return 5;
      }
    case 'MIRA':
      switch (quote) {
        case 'KRW':
          return 2;
        case 'USD':
        default:
          return 4;
      }
    case 'XAN':
      switch (quote) {
        case 'KRW':
          return 3;
        case 'USD':
        default:
          return 5;
      }
    default:
      return defaultDecimals;
  }
};
