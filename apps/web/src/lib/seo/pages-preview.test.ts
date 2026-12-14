// @vitest-environment node
import {expect,it,vi,afterEach} from "vitest";
import {previewHtml,servePreview} from "./pages-preview";
import {getMockEventList} from "../../services/events.mock";
const shell='<title>Default</title><meta name="description" content="default"><div id="root"></div>';
const env={ASSETS:{fetch:async()=>new Response(shell)}};
afterEach(()=>vi.unstubAllGlobals());
it("escapes headings, attributes and JSON-LD before React loads",()=>{
 const value='</script><script>alert("test")</script>';
 const result=previewHtml(shell,{title:value,canonicalPath:"/free",description:value,jsonLd:{name:value}},"");
 expect(result).not.toContain(value);
 expect(result).toContain("\\u003c/script>");
 expect(result).toContain('property="og:image"');
 expect(result).toContain("<h1>&lt;");
 expect(result.match(/name="description"/g)).toHaveLength(1);
});
it("returns canonical HTML for a public event and a real 404 for missing slugs",async()=>{
 const item=getMockEventList()[0]!;
 const context={env,request:new Request("https://example.org/event/alias")};
 vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(Response.json({ok:true,data:item})).mockResolvedValueOnce(new Response(null,{status:404})));
 const response=await servePreview(context);
 expect(response.headers.get("cache-control")).toBe("no-store");
 const html=await response.text();
 expect(html).toContain("/event/"+item.event.slug);
 expect(html).toContain('id="seo-json-ld"');
 expect((await servePreview(context)).status).toBe(404);
});
it("renders links to confirmed free performances in initial HTML",async()=>{
 const item=getMockEventList()[0]!;
 const event={...item.event,status:"scheduled",isFree:true,priceMin:0,priceMax:0,startTs:new Date(Date.now()+600000).toISOString(),endTs:null,externalUrl:"https://organizer.example"};
 vi.stubGlobal("fetch",vi.fn(async()=>Response.json({ok:true,data:{items:[{...item,event}]}})));
 const response=await servePreview({env,request:new Request("https://example.org/free")});
 expect(await response.text()).toContain('href="/event/'+event.slug);
});
