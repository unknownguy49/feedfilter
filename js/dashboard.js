function clearError(){
    document.getElementById(
        "errorDiv"
    ).textContent=""
}

function setStatus(message){
    document.getElementById(
        "statDiv"
    ).innerHTML=message||""
}

function esc(value){
    return String(value??"").replace(
        /[&<>"']/g,
        c=>({
            "&":"&amp;",
            "<":"&lt;",
            ">":"&gt;",
            "\"":"&quot;",
            "'":"&#39;"
        }[c])
    )
}

function renderViewer(
    viewer,
    followers,
    followings,
    reciprocal
){
    const name=document.getElementById(
        "nameDiv"
    )

    if(viewer){
        const username=viewer.username
            ?esc(viewer.username)
            :"Unknown user"

        const profileUsername=viewer.username
            ?encodeURIComponent(
                viewer.username
            )
            :""

        const profileLink=profileUsername
            ?`https://www.instagram.com/${profileUsername}/`
            :"https://www.instagram.com/"

        name.innerHTML=`
            <h2>
                <a
                    href="${profileLink}"
                    target="_blank"
                    rel="noopener"
                >
                    @${username}
                </a>
            </h2>

            <div class="fullname">
                ${esc(viewer.full_name||"")}
            </div>

            <div class="scan-status">
                Scan complete.
            </div>
        `
    }

    if(
        followers&&
        followings&&
        reciprocal!==null&&
        reciprocal!==undefined
    ){
        const notBack=
            followings.length-reciprocal

        const ratio=
            followings.length
            ?followers.length/followings.length
            :0

        const displayRatio=
            ratio.toFixed(2)

        const meterRatio=
            Math.min(ratio,5)

        const meterPosition=
            (meterRatio/5)*100

        document.getElementById(
            "statsDiv"
        ).innerHTML=`
            <div class="stat">
                <div class="stat-label">
                    FOLLOWERS
                </div>

                <div class="stat-value">
                    ${followers.length}
                </div>
            </div>

            <div class="stat">
                <div class="stat-label">
                    FOLLOWING
                </div>

                <div class="stat-value">
                    ${followings.length}
                </div>
            </div>

            <div class="stat good">
                <div class="stat-label">
                    MUTUAL
                </div>

                <div class="stat-value">
                    ${reciprocal}
                </div>
            </div>

            <div class="stat warn">
                <div class="stat-label">
                    NOT FOLLOWING BACK
                </div>

                <div class="stat-value">
                    ${notBack}
                </div>
            </div>
        `

        const ratioElement=
            document.getElementById(
                "ratioInline"
            )

        if(ratioElement){
            ratioElement.innerHTML=`
                <div class="ratio-inline">
                    <div class="ratio-inline-top">
                        <span class="ratio-inline-label">
                            FOLLOWER RATIO
                        </span>

                        <span class="ratio-inline-value">
                            ${displayRatio}×
                        </span>

                        <span class="ratio-inline-detail">
                            ${followers.length} / ${followings.length}
                        </span>
                    </div>

                    <div class="ratio-meter">
                        <div class="ratio-track"></div>

                        <div
                            class="ratio-marker"
                            style="left:${meterPosition}%"
                        ></div>
                    </div>

                    <div class="ratio-scale">
                        <span>0×</span>
                        <span>1×</span>
                        <span>2×</span>
                        <span>3×</span>
                        <span>4×</span>
                        <span>5×+</span>
                    </div>
                </div>
            `
        }
    }
}

function panelHead(
    target,
    title,
    count,
    type
){
    document.getElementById(
        target
    ).innerHTML=`
        <div class="panel-head">
            <div class="panel-title-row">
                <div class="panel-title">
                    ${title}
                    <span class="count">
                        ${count}
                    </span>
                </div>
            </div>

            <div class="panel-tools">
                <input
                    id="${type}Search"
                    class="search"
                    type="search"
                    placeholder="Search username or name..."
                >

                <select
                    id="${type}Filter"
                    class="filter"
                >
                    <option value="all">
                        Everyone
                    </option>

                    <option value="yes">
                        ${
                            type==="following"
                            ?"Follows you back"
                            :"You follow back"
                        }
                    </option>

                    <option value="no">
                        ${
                            type==="following"
                            ?"Doesn't follow you back"
                            :"You don't follow back"
                        }
                    </option>
                </select>
            </div>
        </div>
    `

    document.getElementById(
        `${type}Search`
    ).addEventListener(
        "input",
        ()=>applyFilter(type)
    )

    document.getElementById(
        `${type}Filter`
    ).addEventListener(
        "change",
        ()=>applyFilter(type)
    )
}

function applyFilter(type){
    const rows=document.querySelectorAll(
        `#${type}Table tbody tr`
    )

    const query=(
        document.getElementById(
            `${type}Search`
        )?.value||
        ""
    ).trim().toLowerCase()

    const filter=
        document.getElementById(
            `${type}Filter`
        )?.value||
        "all"

    let visible=0

    rows.forEach(row=>{
        const text=
            row.dataset.search||
            ""

        const status=
            row.dataset.status

        const showText=
            !query||
            text.includes(query)

        const showStatus=
            filter==="all"||
            filter===status

        const show=
            showText&&
            showStatus

        row.style.display=
            show
            ?""
            :"none"

        if(show){
            visible++
        }
    })

    const empty=
        document.getElementById(
            `${type}Empty`
        )

    if(empty){
        empty.style.display=
            visible
            ?"none"
            :"block"
    }
}

function renderFollowers(users){
    const container=
        document.getElementById(
            "contentDiv2"
        )

    panelHead(
        "followersHead",
        "Your Followers",
        users.length,
        "followers"
    )

    let html=`
        <div class="table-wrap">
            <table id="followersTable">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>USERNAME</th>
                        <th>FULL NAME</th>
                        <th>YOU FOLLOW BACK</th>
                    </tr>
                </thead>

                <tbody>
    `

    users.forEach((user,index)=>{
        const back=
            !!user.followed_by_viewer

        const search=`
            ${user.username||""}
            ${user.full_name||""}
        `.toLowerCase()

        html+=`
            <tr
                data-search="${esc(search)}"
                data-status="${back?"yes":"no"}"
            >
                <td>
                    ${index+1}
                </td>

                <td class="username">
                    <a
                        href="https://www.instagram.com/${encodeURIComponent(user.username)}/"
                        target="_blank"
                        rel="noopener"
                    >
                        ${esc(user.username)}
                    </a>
                </td>

                <td class="fullname-cell">
                    ${esc(
                        user.full_name||
                        "—"
                    )}
                </td>

                <td>
                    <span
                        class="status-chip ${
                            back
                            ?"status-yes"
                            :"status-no"
                        }"
                    >
                        ${
                            back
                            ?"You follow back"
                            :"You don't follow back"
                        }
                    </span>
                </td>
            </tr>
        `
    })

    html+=`
                </tbody>
            </table>

            <div
                id="followersEmpty"
                class="empty"
                style="display:none"
            >
                No users match this filter.
            </div>
        </div>
    `

    container.innerHTML=html
}

function renderFollowing(users){
    const container=
        document.getElementById(
            "contentDiv1"
        )

    panelHead(
        "followingHead",
        "Your Following",
        users.length,
        "following"
    )

    let html=`
        <div class="table-wrap">
            <table id="followingTable">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>USERNAME</th>
                        <th>FULL NAME</th>
                        <th>FOLLOWS YOU BACK</th>
                    </tr>
                </thead>

                <tbody>
    `

    users.forEach((user,index)=>{
        const back=
            !!user.backfollow

        const search=`
            ${user.username||""}
            ${user.full_name||""}
        `.toLowerCase()

        html+=`
            <tr
                data-search="${esc(search)}"
                data-status="${back?"yes":"no"}"
            >
                <td>
                    ${index+1}
                </td>

                <td class="username">
                    <a
                        href="https://www.instagram.com/${encodeURIComponent(user.username)}/"
                        target="_blank"
                        rel="noopener"
                    >
                        ${esc(user.username)}
                    </a>
                </td>

                <td class="fullname-cell">
                    ${esc(
                        user.full_name||
                        "—"
                    )}
                </td>

                <td>
                    <span
                        class="status-chip ${
                            back
                            ?"status-yes"
                            :"status-no"
                        }"
                    >
                        ${
                            back
                            ?"Follows you back"
                            :"Doesn't follow you back"
                        }
                    </span>
                </td>
            </tr>
        `
    })

    html+=`
                </tbody>
            </table>

            <div
                id="followingEmpty"
                class="empty"
                style="display:none"
            >
                No users match this filter.
            </div>
        </div>
    `

    container.innerHTML=html
}

function startScan(){
    clearError()

    document.getElementById(
        "contentDiv1"
    ).innerHTML=`
        <div class="loading">
            Scanning...
        </div>
    `

    document.getElementById(
        "contentDiv2"
    ).innerHTML=`
        <div class="loading">
            Scanning...
        </div>
    `

    document.getElementById(
        "statsDiv"
    ).innerHTML=""

    const ratioElement=
        document.getElementById(
            "ratioInline"
        )

    if(ratioElement){
        ratioElement.innerHTML=""
    }

    setStatus(
        "Scanning Instagram..."
    )

    document.getElementById(
        "rescanButton"
    ).disabled=true

    chrome.runtime.sendMessage(
        {
            type:"start-scan"
        },
        response=>{
            if(chrome.runtime.lastError){
                document.getElementById(
                    "errorDiv"
                ).textContent=
                    chrome.runtime.lastError.message

                document.getElementById(
                    "rescanButton"
                ).disabled=false

                return
            }

            if(
                !response?.ok&&
                response?.error
            ){
                document.getElementById(
                    "errorDiv"
                ).textContent=
                    response.error

                document.getElementById(
                    "rescanButton"
                ).disabled=false
            }
        }
    )
}

chrome.runtime.onMessage.addListener(
    message=>{
        if(
            message?.action===
            "scanStepFinished"
        ){
            if(message.type==="main"){
                renderViewer(
                    message.viewer,
                    null,
                    null,
                    null
                )

                setStatus(
                    "Connected. Loading your followers..."
                )
            }

            if(message.type==="followers"){
                renderViewer(
                    message.viewer,
                    message.followers,
                    null,
                    null
                )

                setStatus(
                    `Loading followers: <b>${message.followers?.length||0}</b>`
                )
            }

            if(message.type==="following"){
                renderViewer(
                    message.viewer,
                    message.followers||null,
                    message.followings,
                    null
                )

                setStatus(
                    `Loading following: <b>${message.followings?.length||0}</b>`
                )
            }

            if(message.type==="count"){
                renderViewer(
                    message.viewer,
                    message.followers,
                    message.followings,
                    message.reciprocal
                )

                renderFollowers(
                    message.followers||[]
                )

                renderFollowing(
                    message.followings||[]
                )

                setStatus(
                    "Scan complete."
                )

                document.getElementById(
                    "rescanButton"
                ).disabled=false
            }
        }

        if(message?.action==="error"){
            document.getElementById(
                "errorDiv"
            ).textContent=
                message.message||
                "Scan failed."

            setStatus("")

            document.getElementById(
                "rescanButton"
            ).disabled=false
        }
    }
)

document.addEventListener(
    "DOMContentLoaded",
    ()=>{
        chrome.runtime.sendMessage({
            type:"register-dashboard"
        })

        document.getElementById(
            "rescanButton"
        ).addEventListener(
            "click",
            startScan
        )

        chrome.runtime.sendMessage(
            {
                type:"get-scan-data"
            },
            response=>{
                if(
                    response?.viewer&&
                    response?.followers?.length!==undefined&&
                    response?.followings?.length!==undefined
                ){
                    renderViewer(
                        response.viewer,
                        response.followers,
                        response.followings,
                        response.reciprocal
                    )

                    renderFollowers(
                        response.followers||[]
                    )

                    renderFollowing(
                        response.followings||[]
                    )

                    setStatus(
                        "Previous scan loaded."
                    )

                    document.getElementById(
                        "rescanButton"
                    ).disabled=false
                }else{
                    startScan()
                }
            }
        )
    }
)