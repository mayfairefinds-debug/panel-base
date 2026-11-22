export function validLocalDate(value) {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;
 const [year,month,day]=value.split('-').map(Number),date=new Date(year,month-1,day,12);
 return year>=1900&&year<=2200&&date.getFullYear()===year&&date.getMonth()===month-1&&date.getDate()===day;
}
export function localSchedule(date,time,now=Date.now()) {
 if(!date)return {status:'unscheduled',timestamp:null};
 if(!validLocalDate(date)||time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))return {status:'invalid',timestamp:null};
 const [year,month,day]=date.split('-').map(Number),[hour,minute]=(time||'23:59').split(':').map(Number);
 const value=new Date(year,month-1,day,hour,minute);
 if(value.getHours()!==hour||value.getMinutes()!==minute)return {status:'invalid',timestamp:null};
 return {status:value.getTime()<now?'past':'upcoming',timestamp:value.getTime()};
}
