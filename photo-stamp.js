// ==========================================
// KOMPRESI, STAMP OTOMATIS & UPLOAD FOTO
// ==========================================
const PhotoStamp = {
  compressAndStamp(file, stampLines) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('File foto belum dipilih.'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            const maxWidth = 960;
            const scale = Math.min(1, maxWidth / img.width);
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);

            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const barHeight = 96;
            const barY = canvas.height - barHeight;

            ctx.fillStyle = 'rgba(13, 59, 60, 0.88)';
            ctx.fillRect(0, barY, canvas.width, barHeight);

            ctx.fillStyle = '#f97316';
            ctx.fillRect(0, barY, canvas.width, 4);

            ctx.fillStyle = '#fdba74';
            ctx.font = 'bold 15px sans-serif';
            ctx.fillText(stampLines[0] || '', 14, barY + 26);

            ctx.fillStyle = '#ffffff';
            ctx.font = '13px sans-serif';
            ctx.fillText(stampLines[1] || '', 14, barY + 52);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = '12px sans-serif';
            ctx.fillText(stampLines[2] || '', 14, barY + 76);

            canvas.toBlob(
              (blob) => {
                if (!blob) {
                  reject(new Error('Gagal memproses blob gambar.'));
                  return;
                }
                resolve(blob);
              },
              'image/jpeg',
              0.8
            );
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error('Gagal memuat gambar untuk di-stamp.'));
        img.src = event.target.result;
      };
      reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
      reader.readAsDataURL(file);
    });
  },

  async uploadStampedPhoto(dbClient, { studioName, showKe, cekKe, stampedBlob }) {
    const safeStudio = studioName.replace(/\s+/g, '');
    const fileName = `${Date.now()}_${safeStudio}_show${showKe}_cek${cekKe}.jpg`;

    const { error: uploadError } = await dbClient.storage
      .from(SUPABASE_CONFIG.storageBucket)
      .upload(fileName, stampedBlob, { contentType: 'image/jpeg' });

    if (uploadError) {
      throw uploadError;
    }

    const { data: urlData } = dbClient.storage
      .from(SUPABASE_CONFIG.storageBucket)
      .getPublicUrl(fileName);

    return {
      fileName,
      publicUrl: urlData.publicUrl
    };
  }
};
