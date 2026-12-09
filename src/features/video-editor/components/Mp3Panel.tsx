import React, {useState} from 'react';
import {Pressable,ScrollView, Text, View} from 'react-native';
import {useVideoStudioTheme} from './videoStudioTheme';
import {videoToolStyles} from './videoToolStyles';
import {TrimTimeline} from './TrimTimeline';
import {formatTime, fullRange, type TrimRange} from '../domain/trimRange';
import {estimateMp3Bytes, MP3_BITRATES, type Mp3Bitrate, type Mp3Channels, type Mp3Settings} from '../domain/mp3Plan';
type Props = {durationMs:number; disabled:boolean; onOriginal:()=>void; onPreview:(range:TrimRange)=>void; onExport:(settings:Mp3Settings)=>void};
export function Mp3Panel({durationMs,disabled,onOriginal,onPreview,onExport}:Props) {
 const c=useVideoStudioTheme();
 const styles=videoToolStyles(c);
  const [range,setRange]=useState<TrimRange>(()=>fullRange(durationMs));
  const [bitrate,setBitrate]=useState<Mp3Bitrate>(192);
  const [channels,setChannels]=useState<Mp3Channels>(2);
  const settings:Mp3Settings={range,bitrate,channels};
  const bytes=estimateMp3Bytes(settings,durationMs);
  const choose=(label:string,fn:()=>void,selected=false,primary=false,caption=label)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected}} disabled={disabled} onPress={fn} style={[styles.button,(selected||primary)&&styles.active,disabled&&styles.disabled]}><Text style={[styles.text,(selected||primary)&&styles.activeText]}>{caption}</Text></Pressable>;
  return <View style={styles.root}>
    <View style={styles.row}><Text style={[styles.heading,{flex:1,minWidth:90}]}>Video to MP3</Text>{choose('Convert & save MP3',()=>onExport(settings),false,true,'Convert MP3')}</View>
    <Text style={styles.hint}>{formatTime(range.endMs-range.startMs)} · {bitrate} kbps · {channels===1?'Mono':'Stereo'} · ~{bytes>=1000000?`${(bytes/1000000).toFixed(2)} MB`:`${Math.ceil(bytes/1000)} KB`}</Text>
    <TrimTimeline compact selectionLabel="Audio to extract" durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
    <View style={styles.row}>{choose('Preview selection',()=>onPreview(range))}{choose('Use full video',()=>{setRange(fullRange(durationMs));onOriginal();})}</View>
    <Text style={styles.heading}>Bitrate</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{MP3_BITRATES.map(n=>choose(`${n} kbps`,()=>setBitrate(n),n===bitrate))}</ScrollView>
    <Text style={styles.heading}>Channels · 44.1 kHz</Text>
    <View style={styles.row}>{choose('Mono',()=>setChannels(1),channels===1)}{choose('Stereo',()=>setChannels(2),channels===2)}</View>
    <Text style={styles.hint}>Estimated file size: {bytes>=1000000?`${(bytes/1000000).toFixed(2)} MB`:`${Math.ceil(bytes/1000)} KB`} (excludes padding and metadata).</Text>
    <Text style={styles.hint}>Encoding at a higher bitrate cannot restore detail missing from the original audio.</Text>
    <Text style={styles.hint}>Saved to Music/IVEditor. The original video remains unchanged.</Text>
  </View>;
}
