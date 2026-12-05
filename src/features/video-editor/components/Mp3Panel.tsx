import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {TrimTimeline} from './TrimTimeline';
import {formatTime, fullRange, type TrimRange} from '../domain/trimRange';
import {estimateMp3Bytes, MP3_BITRATES, type Mp3Bitrate, type Mp3Channels, type Mp3Settings} from '../domain/mp3Plan';
type Props = {durationMs:number; disabled:boolean; onOriginal:()=>void; onPreview:(range:TrimRange)=>void; onExport:(settings:Mp3Settings)=>void};
export function Mp3Panel({durationMs,disabled,onOriginal,onPreview,onExport}:Props) {
  const [range,setRange]=useState<TrimRange>(()=>fullRange(durationMs));
  const [bitrate,setBitrate]=useState<Mp3Bitrate>(192);
  const [channels,setChannels]=useState<Mp3Channels>(2);
  const settings:Mp3Settings={range,bitrate,channels};
  const bytes=estimateMp3Bytes(settings,durationMs);
  const choose=(label:string,fn:()=>void,selected=false)=><Pressable key={label} accessibilityRole="button" accessibilityState={{disabled,selected}} disabled={disabled} onPress={fn} style={[styles.button,selected&&styles.selected,disabled&&styles.disabled]}><Text style={styles.buttonText}>{label}</Text></Pressable>;
  return <View style={styles.root}>
    <Text style={styles.heading}>Extract MP3 audio</Text>
    <Text style={styles.hint}>Choose the section of the original video to convert. No video frames are included in the MP3.</Text>
    <TrimTimeline durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
    <Text style={styles.hint}>Output duration: {formatTime(range.endMs-range.startMs)}</Text>
    <View style={styles.row}>{choose('Preview selection',()=>onPreview(range))}{choose('Use full video',()=>{setRange(fullRange(durationMs));onOriginal();})}</View>
    <Text style={styles.heading}>Bitrate</Text>
    <View style={styles.row}>{MP3_BITRATES.map(n=>choose(`${n} kbps`,()=>setBitrate(n),n===bitrate))}</View>
    <Text style={styles.heading}>Channels · 44.1 kHz</Text>
    <View style={styles.row}>{choose('Mono',()=>setChannels(1),channels===1)}{choose('Stereo',()=>setChannels(2),channels===2)}</View>
    <Text style={styles.hint}>Estimated file size: {bytes>=1000000?`${(bytes/1000000).toFixed(2)} MB`:`${Math.ceil(bytes/1000)} KB`} (excludes padding and metadata).</Text>
    <Text style={styles.hint}>Encoding at a higher bitrate cannot restore detail missing from the original audio.</Text>
    {choose('Convert & save MP3',()=>onExport(settings))}
    <Text style={styles.hint}>Saved to Music/IVEditor. The original video remains unchanged.</Text>
  </View>;
}
const styles=StyleSheet.create({root:{gap:10,backgroundColor:'#20242c',padding:12,borderRadius:10},heading:{color:'#fff',fontWeight:'700',fontSize:15},hint:{color:'#b9c1ce',fontSize:12},row:{flexDirection:'row',flexWrap:'wrap',gap:6},button:{paddingHorizontal:10,paddingVertical:10,minHeight:44,justifyContent:'center',borderRadius:6,backgroundColor:'#414958'},buttonText:{color:'#fff',fontWeight:'600',fontSize:13},selected:{borderWidth:2,borderColor:'#f9c74f'},disabled:{opacity:.45}});
