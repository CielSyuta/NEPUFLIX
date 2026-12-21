using System;
using System.Collections.Generic;
using System.IO;
using System.Media;
using System.Net;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

internal static class Studio {
    static readonly Dictionary<string,object> Config=Read();
    static Dictionary<string,object> Read() {
        try {
            string path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"nepu-lounge","build.json");
            return new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(path));
        } catch { return new Dictionary<string,object>(); }
    }
    internal static string Https(string key,string fallback) {
        object value; Uri uri;
        if(Config.TryGetValue(key,out value)&&Uri.TryCreate(value as string,UriKind.Absolute,out uri)&&uri.Scheme=="https"&&uri.UserInfo=="")return uri.AbsoluteUri;
        return fallback;
    }
    internal static readonly string Home=Https("homeUrl","https://nepu.io/");
    internal static readonly string Status=Https("statusUrl","https://rar.to/");
    internal static async Task<bool> Available() {
        try {
            var req=(HttpWebRequest)WebRequest.Create(Home);
            req.Method="HEAD";req.AllowAutoRedirect=false;
            var result=req.GetResponseAsync();
            if(await Task.WhenAny(result,Task.Delay(6500))!=result)req.Abort();
            using(var response=(HttpWebResponse)await result)return (int)response.StatusCode<500;
        } catch(WebException e) {
            using(var response=e.Response as HttpWebResponse) {
                if(response==null)return false;
                int code=(int)response.StatusCode;
                return code==401||code==403||code==405||code==429;
            }
        } catch {return false;}
    }
    internal static void Chime() {
        object v;if(Config.TryGetValue("startupMusic",out v)&&Object.Equals(v,false))return;
        Task.Run(delegate {
            try {
                const int rate=22050,count=26460;
                using(var bytes=new MemoryStream())using(var w=new BinaryWriter(bytes)) {
                    w.Write(0x46464952);w.Write(36+2*count);w.Write(0x45564157);w.Write(0x20746d66);w.Write(16);
                    w.Write((short)1);w.Write((short)1);w.Write(rate);w.Write(rate*2);w.Write((short)2);w.Write((short)16);
                    w.Write(0x61746164);w.Write(2*count);
                    double[] notes={369.99,554.37,739.99};
                    for(int i=0;i<count;i++){
                        double t=(double)i/rate, value=0;
                        for(int j=0;j<notes.Length;j++){double age=t-j*.14;if(age>=0)value+=Math.Sin(2*Math.PI*notes[j]*age)*Math.Min(age*70,1)*Math.Exp(-6*age);}
                        w.Write((short)(value*1250));
                    }
                    bytes.Position=0;using(var player=new SoundPlayer(bytes))player.PlaySync();
                }
            } catch {}
        });
    }
}
