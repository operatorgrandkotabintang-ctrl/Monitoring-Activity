// ==========================================
// LOGIKA OKUPANSI, SUHU AC & URUTAN CEK
// ==========================================
const ACRules = {
  getStudioSeats(studioName) {
    return STUDIO_CONFIG[studioName]?.seats || 0;
  },

  calculateOccupancyPct(studioName, penonton) {
    const seats = this.getStudioSeats(studioName);
    const count = Number(penonton);
    if (!seats || isNaN(count) || count < 0) return 0;
    return (count / seats) * 100;
  },

  getTargetRule(studioName, penonton) {
    const count = Number(penonton);
    const seats = this.getStudioSeats(studioName);

    if (isNaN(count) || count <= 0) {
      return AC_TEMP_RULES[0];
    }

    const pct = (count / seats) * 100;

    for (let i = 1; i < AC_TEMP_RULES.length; i++) {
      const rule = AC_TEMP_RULES[i];
      if (pct > rule.minPct && pct <= rule.maxPct) {
        return rule;
      }
    }

    return AC_TEMP_RULES[AC_TEMP_RULES.length - 1];
  },

  evaluateTemperature(studioName, penonton, suhuAc) {
    const count = Number(penonton);
    const seats = this.getStudioSeats(studioName);
    const pct = this.calculateOccupancyPct(studioName, count);
    const pctFormatted = Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
    const isOverCapacity = seats > 0 && count > seats;
    const rule = this.getTargetRule(studioName, count);

    const tempVal = parseFloat(suhuAc);
    const hasTemp = suhuAc !== '' && suhuAc !== null && !isNaN(tempVal);

    const isWithinTarget = hasTemp
      ? (tempVal >= rule.minTemp - 0.001 && tempVal <= rule.maxTemp + 0.001)
      : false;

    const isAbnormal = hasTemp ? !isWithinTarget : false;

    return {
      penonton: isNaN(count) ? 0 : count,
      seats,
      pct,
      pctFormatted,
      isOverCapacity,
      rule,
      hasTemp,
      tempVal,
      isWithinTarget,
      isAbnormal
    };
  },

  getUsedCheckNumbers(logs, studioName, showKe) {
    if (!studioName || !showKe) return [];
    const used = new Set();
    logs.forEach((item) => {
      if (item.nama_studio === studioName && Number(item.show_ke) === Number(showKe)) {
        used.add(Number(item.cek_ke) || 1);
      }
    });
    return Array.from(used).sort((a, b) => a - b);
  },

  getCheckOptions(logs, studioName, showKe) {
    const usedNumbers = this.getUsedCheckNumbers(logs, studioName, showKe);
    const maxUsed = usedNumbers.length > 0 ? Math.max(...usedNumbers) : 0;

    const totalSlots = Math.max(3, maxUsed + 1);
    const options = [];

    for (let cek = 1; cek <= totalSlots; cek++) {
      options.push({
        cekKe: cek,
        used: usedNumbers.includes(cek)
      });
    }

    const nextAvailable = options.find((opt) => !opt.used)?.cekKe || (maxUsed + 1);

    return {
      usedNumbers,
      nextAvailable,
      options
    };
  }
};
