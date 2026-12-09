/** Measurements use the measured safe-area frame, in dp. */
export function launchLayout(width: number,height: number,fontScale: number) {
  const contentWidth=Math.min(width,540);
  const compact=height<620||fontScale>1.3||width>height;
  const inset=width<340?12:16;
  const available=Math.max(1,contentWidth-2*inset);
  return {
    compact,inset,
    artworkHeight:Math.max(64,Math.min(490,Math.round(available*1.24),Math.round(height*(compact?.42:.53)))),
    titleSize:Math.max(21,Math.min(29,Math.round(contentWidth*.069))),
    actionWidth:Math.min(available,Math.max(152,Math.min(232,Math.round(contentWidth*.58)))),
    // The painted pill is smaller than its accessible hit area; large text may expand it.
    actionHeight:Math.max(40,Math.min(44,Math.round(height*.058))),
    footerBottom:compact?10:Math.max(16,Math.min(30,Math.round(height*.035))),
    footerGap:compact?8:Math.max(16,Math.min(24,Math.round(height*.028))),
    crownHeight:Math.max(66,Math.min(150,Math.round(height*(compact?.15:.19)))),
    featureHeight:compact?80:Math.max(88,Math.min(112,Math.round(height*.14))),
    splashMark:Math.max(64,Math.min(164,Math.round(width*.43),Math.round(height*.24))),
    progressWidth:Math.min(220,Math.round(contentWidth*.65)),
  };
}
