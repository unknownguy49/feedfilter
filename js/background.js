let instagramTabId=null
let dashboardTabIds=new Set()
let scanState={
    scanId:0,
    viewer:null,
    followers:[],
    followings:[],
    reciprocal:0,
    lastScanActionTime:0
}

const APP_ID="936619743392459"
const PAGE_SIZE=100
const PAGE_DELAY=2500

function sendToDashboard(message){
    for(const tabId of dashboardTabIds){
        chrome.tabs.sendMessage(
            tabId,
            message,
            ()=>{void chrome.runtime.lastError}
        )
    }
}

function fail(message){
    sendToDashboard({
        action:"error",
        type:"generic",
        message
    })
}

async function getInstagramUserId(tabId){
    const cookie=await chrome.cookies.get({
        url:"https://www.instagram.com/",
        name:"ds_user_id"
    }).catch(()=>null)

    if(cookie?.value){
        return{
            userId:decodeURIComponent(cookie.value),
            user:null
        }
    }

    try{
        const results=await chrome.scripting.executeScript({
            target:{tabId},
            world:"MAIN",
            func:()=>{
                const html=document.documentElement?.innerHTML||""

                const patterns=[
                    /"viewerId"\s*:\s*"([1-9][0-9]*)"/,
                    /"ds_user_id"\s*:\s*"([1-9][0-9]*)"/,
                    /"user_id"\s*:\s*"([1-9][0-9]*)"/,
                    /"actorID"\s*:\s*"([1-9][0-9]*)"/
                ]

                for(const pattern of patterns){
                    const match=html.match(pattern)

                    if(match?.[1]){
                        return{
                            userId:match[1]
                        }
                    }
                }

                return{
                    userId:null
                }
            }
        })

        const result=results?.[0]?.result

        if(result?.userId){
            return{
                userId:String(result.userId),
                user:null
            }
        }
    }catch(error){
        return{
            userId:null,
            user:null,
            status:0,
            message:error?.message||String(error)
        }
    }

    return{
        userId:null,
        user:null,
        status:401,
        message:"Instagram did not expose the logged-in account to the extension."
    }
}

async function getInstagramProfile(tabId,userId){
    try{
        const results=await chrome.scripting.executeScript({
            target:{tabId},
            world:"MAIN",
            func:(userId)=>{
                const html=document.documentElement?.innerHTML||""
                const escapedUserId=String(userId).replace(
                    /[.*+?^${}()|[\]\\]/g,
                    "\\$&"
                )

                const patterns=[
                    new RegExp(
                        `"(?:pk|id)"\\s*:\\s*"${escapedUserId}"\\s*,\\s*"username"\\s*:\\s*"([^"]+)"`
                    ),
                    new RegExp(
                        `"(?:pk|id)"\\s*:\\s*${escapedUserId}\\s*,\\s*"username"\\s*:\\s*"([^"]+)"`
                    ),
                    new RegExp(
                        `"username"\\s*:\\s*"([^"]+)"\\s*,\\s*"(?:pk|id)"\\s*:\\s*"${escapedUserId}"`
                    ),
                    new RegExp(
                        `"username"\\s*:\\s*"([^"]+)"\\s*,\\s*"(?:pk|id)"\\s*:\\s*${escapedUserId}`
                    )
                ]

                for(const pattern of patterns){
                    const match=html.match(pattern)

                    if(match?.[1]){
                        return{
                            username:match[1],
                            full_name:""
                        }
                    }
                }

                const scripts=[...document.scripts]

                for(const script of scripts){
                    const text=script.textContent||""

                    if(!text.includes(String(userId))){
                        continue
                    }

                    const usernamePatterns=[
                        new RegExp(
                            `"(?:pk|id)"\\s*:\\s*"${escapedUserId}"[\\s\\S]{0,500}?"username"\\s*:\\s*"([^"]+)"`
                        ),
                        new RegExp(
                            `"username"\\s*:\\s*"([^"]+)"[\\s\\S]{0,500}?"(?:pk|id)"\\s*:\\s*"${escapedUserId}"`
                        )
                    ]

                    for(const pattern of usernamePatterns){
                        const match=text.match(pattern)

                        if(match?.[1]){
                            return{
                                username:match[1],
                                full_name:""
                            }
                        }
                    }
                }

                const meta=document.querySelector(
                    'meta[property="og:title"]'
                )?.content||""

                const metaPatterns=[
                    /(?:^|\s)([A-Za-z0-9._]+)\s+\(@([A-Za-z0-9._]+)\)/i,
                    /^([A-Za-z0-9._]+)\s+·\s+Instagram/i
                ]

                for(const pattern of metaPatterns){
                    const match=meta.match(pattern)

                    if(match){
                        return{
                            username:match[2]||match[1]||"",
                            full_name:""
                        }
                    }
                }

                const title=document.title||""

                const titleMatch=title.match(
                    /^([A-Za-z0-9._]+)(?:\s*·|\s+\|)\s*Instagram/i
                )

                if(titleMatch?.[1]){
                    return{
                        username:titleMatch[1],
                        full_name:""
                    }
                }

                return{
                    username:"",
                    full_name:""
                }
            },
            args:[String(userId)]
        })

        return results?.[0]?.result||{
            username:"",
            full_name:""
        }
    }catch{
        return{
            username:"",
            full_name:""
        }
    }
}

async function runInstagram(tabId,kind,cursor){
    try{
        const identity=await getInstagramUserId(tabId)

        if(!identity?.userId){
            return{
                ok:false,
                status:identity?.status||401,
                error:
                    identity?.message||
                    "Instagram did not return the logged-in account."
            }
        }

        const userId=identity.userId

        if(kind==="me"){
            return{
                ok:true,
                status:200,
                data:{
                    user:{
                        pk:userId,
                        id:userId,
                        username:""
                    }
                }
            }
        }

        const results=await chrome.scripting.executeScript({
            target:{tabId},
            world:"MAIN",
            func:async(
                kind,
                cursor,
                pageSize,
                userId,
                appId
            )=>{
                try{
                    const path=
                        `/api/v1/friendships/${encodeURIComponent(userId)}/${kind}/?count=${pageSize}`+
                        `${cursor?`&max_id=${encodeURIComponent(cursor)}`:""}`

                    const response=await fetch(
                        path,
                        {
                            credentials:"include",
                            cache:"no-store",
                            headers:{
                                "X-IG-App-ID":appId
                            }
                        }
                    )

                    const text=await response.text()

                    let data=null

                    try{
                        data=JSON.parse(text)
                    }catch{}

                    if(!response.ok){
                        return{
                            ok:false,
                            status:response.status,
                            error:
                                data?.message||
                                `Instagram returned HTTP ${response.status}`,
                            retryAfter:
                                response.headers.get("Retry-After")||"",
                            data
                        }
                    }

                    if(!data){
                        return{
                            ok:false,
                            status:response.status,
                            error:"Instagram returned invalid JSON."
                        }
                    }

                    return{
                        ok:true,
                        status:response.status,
                        data
                    }
                }catch(error){
                    return{
                        ok:false,
                        status:0,
                        error:error?.message||String(error)
                    }
                }
            },
            args:[
                kind,
                cursor,
                PAGE_SIZE,
                userId,
                APP_ID
            ]
        })

        return results?.[0]?.result
    }catch(error){
        return{
            ok:false,
            status:0,
            error:error?.message||String(error)
        }
    }
}

async function wait(ms){
    await new Promise(
        resolve=>setTimeout(resolve,ms)
    )
}

async function scanList(tabId,kind,scanId){
    const list=[]
    const seen=new Set()
    let cursor=null

    while(true){
        if(scanState.scanId!==scanId){
            return null
        }

        const result=await runInstagram(
            tabId,
            kind,
            cursor
        )

        if(!result?.ok){
            const status=result?.status

            if(status===401||status===403){
                throw new Error(
                    "Instagram rejected the request. Open Instagram in this tab, make sure you are logged in, then try again."
                )
            }

            if(status===429){
                const retry=result?.retryAfter

                throw new Error(
                    retry
                    ?`Instagram returned HTTP 429 (rate limited). Retry-After: ${retry} seconds. Do not scan again until that period has passed.`
                    :"Instagram returned HTTP 429 (rate limited). Stop retrying for now and wait before scanning again."
                )
            }

            throw new Error(
                result?.error||
                "Instagram request failed."
            )
        }

        const users=
            Array.isArray(result.data?.users)
            ?result.data.users
            :[]

        if(!users.length){
            break
        }

        for(const user of users){
            const id=String(
                user.pk??
                user.id??
                ""
            )

            if(!id||seen.has(id)){
                continue
            }

            seen.add(id)

            list.push({
                id,
                username:user.username||"",
                full_name:user.full_name||""
            })
        }

        const next=result.data?.next_max_id

        sendToDashboard({
            action:"scanStepFinished",
            type:kind,
            viewer:scanState.viewer,
            followers:
                kind==="followers"
                ?list
                :null,
            followings:
                kind==="following"
                ?list
                :null,
            followersCount:
                kind==="followers"
                ?list.length
                :null,
            followsCount:
                kind==="following"
                ?list.length
                :null
        })

        if(
            !next||
            String(next)===String(cursor)
        ){
            break
        }

        cursor=String(next)

        await wait(PAGE_DELAY)
    }

    return list
}

async function startScan(){
    if(instagramTabId===null){
        throw new Error(
            "No Instagram tab is connected. Open Instagram first and click FeedFilter."
        )
    }

    const tab=await chrome.tabs.get(
        instagramTabId
    )

    if(
        !tab?.url?.startsWith(
            "https://www.instagram.com/"
        )
    ){
        throw new Error(
            "The connected tab is no longer Instagram. Open Instagram and click FeedFilter again."
        )
    }

    const scanId=Date.now()

    scanState={
        scanId,
        viewer:null,
        followers:[],
        followings:[],
        reciprocal:0,
        lastScanActionTime:Date.now()
    }

    const identity=await getInstagramUserId(
        instagramTabId
    )

    if(!identity?.userId){
        throw new Error(
            identity?.message||
            "Instagram did not return the logged-in account. Refresh Instagram, confirm you are logged in, and click FeedFilter again."
        )
    }

    const profile=await getInstagramProfile(
        instagramTabId,
        identity.userId
    )

    scanState.viewer={
        id:String(identity.userId),
        username:profile?.username||"",
        full_name:profile?.full_name||""
    }

    sendToDashboard({
        action:"scanStepFinished",
        type:"main",
        viewer:scanState.viewer
    })

    const followers=await scanList(
        instagramTabId,
        "followers",
        scanId
    )

    if(!followers){
        return
    }

    scanState.followers=followers

    const followings=await scanList(
        instagramTabId,
        "following",
        scanId
    )

    if(!followings){
        return
    }

    scanState.followings=followings

    const followerIds=new Set(
        followers.map(
            user=>user.id
        )
    )

    const followingIds=new Set(
        followings.map(
            user=>user.id
        )
    )

    let reciprocal=0

    for(const user of followers){
        user.followed_by_viewer=
            followingIds.has(user.id)
    }

    for(const user of followings){
        user.backfollow=
            followerIds.has(user.id)

        if(user.backfollow){
            reciprocal++
        }
    }

    scanState.reciprocal=reciprocal
    scanState.lastScanActionTime=Date.now()

    sendToDashboard({
        action:"scanStepFinished",
        type:"count",
        viewer:scanState.viewer,
        followers:scanState.followers,
        followings:scanState.followings,
        reciprocal
    })
}

chrome.runtime.onStartup.addListener(
    async()=>{
        const stored=
            await chrome.storage.session.get(
                "instagramTabId"
            ).catch(()=>({}))

        if(stored?.instagramTabId){
            try{
                const tab=await chrome.tabs.get(
                    stored.instagramTabId
                )

                if(
                    tab?.url?.startsWith(
                        "https://www.instagram.com/"
                    )
                ){
                    instagramTabId=tab.id
                }
            }catch{}
        }
    }
)

chrome.action.onClicked.addListener(
    async tab=>{
        if(
            tab?.url?.startsWith(
                "https://www.instagram.com/"
            )
        ){
            instagramTabId=tab.id

            await chrome.storage.session.set({
                instagramTabId
            })
        }else{
            const stored=
                await chrome.storage.session.get(
                    "instagramTabId"
                ).catch(()=>({}))

            if(stored?.instagramTabId){
                try{
                    const instagramTab=
                        await chrome.tabs.get(
                            stored.instagramTabId
                        )

                    if(
                        instagramTab?.url?.startsWith(
                            "https://www.instagram.com/"
                        )
                    ){
                        instagramTabId=instagramTab.id
                    }
                }catch{}
            }

            if(instagramTabId===null){
                const tabs=await chrome.tabs.query({
                    url:"https://www.instagram.com/*"
                })

                if(tabs.length){
                    instagramTabId=tabs[0].id

                    await chrome.storage.session.set({
                        instagramTabId
                    })
                }
            }
        }

        const dashboard=
            await chrome.tabs.create({
                url:chrome.runtime.getURL(
                    "dashboard.html"
                )
            })

        dashboardTabIds.add(
            dashboard.id
        )
    }
)

chrome.tabs.onRemoved.addListener(
    tabId=>{
        dashboardTabIds.delete(tabId)

        if(tabId===instagramTabId){
            instagramTabId=null

            chrome.storage.session.remove(
                "instagramTabId"
            ).catch(()=>{})
        }
    }
)

chrome.tabs.onUpdated.addListener(
    (tabId,changeInfo,tab)=>{
        if(
            changeInfo.status==="complete"&&
            tab?.url?.startsWith(
                chrome.runtime.getURL(
                    "dashboard.html"
                )
            )
        ){
            dashboardTabIds.add(tabId)
        }
    }
)

chrome.runtime.onMessage.addListener(
    (message,sender,sendResponse)=>{
        if(message?.type==="register-dashboard"){
            if(sender.tab?.id){
                dashboardTabIds.add(
                    sender.tab.id
                )
            }

            sendResponse({
                ok:true
            })

            return true
        }

        if(message?.type==="start-scan"){
            startScan()
                .then(()=>{
                    sendResponse({
                        ok:true
                    })
                })
                .catch(error=>{
                    fail(
                        error?.message||
                        String(error)
                    )

                    sendResponse({
                        ok:false,
                        error:
                            error?.message||
                            String(error)
                    })
                })

            return true
        }

        if(message?.type==="get-scan-data"){
            sendResponse({
                scanId:scanState.scanId,
                viewer:scanState.viewer,
                followers:scanState.followers,
                followings:scanState.followings,
                reciprocal:scanState.reciprocal,
                lastScanActionTime:
                    scanState.lastScanActionTime
            })

            return true
        }
    }
)