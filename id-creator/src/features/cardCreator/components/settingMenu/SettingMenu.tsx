import "./SettingMenu.css"
import CloseIcon from "assets/icons/CloseIcon";
import CustomKeywordMenu from "./CustomKeywordMenu";
import SaveCloudMenu from "./SaveCloudMenu";
import { SaveLocalMenu } from "./SaveLocalMenu";
import { useAppSelector, useAppDispatch } from "stores/AppStore";
import { SettingMenuTab, closeSettingMenu, setSettingDisplayMode } from "features/cardCreator/stores/SettingMenuSlice";
import IconButton from "components/ui/iconButton/IconButton";
import Dialog from "components/ui/dialog/Dialog";

export default function SettingMenu(){
    const isActive = useAppSelector(state => state.settingMenu.isSettingMenuActive)
    const displayMode = useAppSelector(state => state.settingMenu.settingMenuDisplayMode)
    const dispatch = useAppDispatch()

    const close = () => dispatch(closeSettingMenu())

    const displaySettings = ()=>{
        if(displayMode===SettingMenuTab.Local)
            return <SaveLocalMenu close={close}/>
        else if(displayMode===SettingMenuTab.Cloud)
            return <SaveCloudMenu/>
        else if(displayMode===SettingMenuTab.CustomKeywords)
            return <CustomKeywordMenu/>
    }

    return <Dialog open={isActive} onClose={close} label="Settings" className="setting-menu-container" backdropClassName="setting-menu-background" contentClassName="setting-menu-outline">
        <div className="setting-menu-slide-in">
            <IconButton className="close-setting-menu" label="Close settings" onClick={close}><CloseIcon/></IconButton>
            <h1 className="setting-header">Settings</h1>
            <div className="center-element">
                <button className={`main-button ${displayMode===SettingMenuTab.Cloud?"active":""}`} onClick={()=>dispatch(setSettingDisplayMode(SettingMenuTab.Cloud))}>
                    Cloud saves
                </button>
                <button className={`main-button ${displayMode===SettingMenuTab.Local?"active":""}`} onClick={()=>dispatch(setSettingDisplayMode(SettingMenuTab.Local))}>
                    Local saves
                </button>
                <button className={`main-button ${displayMode===SettingMenuTab.CustomKeywords?"active":""}`} onClick={()=>dispatch(setSettingDisplayMode(SettingMenuTab.CustomKeywords))}>
                    Custom keywords
                </button>
            </div>
            <div className="setting-menu-content center-element-vertically">
                {displaySettings()}
            </div>
        </div>
    </Dialog>
}
