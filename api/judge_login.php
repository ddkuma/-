<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

$database = new Database();
$db = $database->getConnection();

$data = json_decode(file_get_contents("php://input"));

// 处理心跳请求
if (!empty($data->heartbeat) && !empty($data->judge_name)) {
    try {
        // 只更新最后活动时间，不改变状态
        $query = "UPDATE judges SET last_active = NOW() WHERE judge_name = :judge_name AND status = 'online'";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':judge_name', $data->judge_name);
        
        if ($stmt->execute()) {
            echo json_encode(array(
                "success" => true,
                "message" => "心跳更新成功"
            ));
        } else {
            echo json_encode(array(
                "success" => false,
                "message" => "心跳更新失败"
            ));
        }
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "服务器错误: " . $e->getMessage()
        ));
    }
    exit;
}

// 处理登出请求
if (!empty($data->logout) && !empty($data->judge_name)) {
    try {
        // 更新评委状态为离线
        $query = "UPDATE judges SET status = 'offline' WHERE judge_name = :judge_name";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':judge_name', $data->judge_name);
        
        if ($stmt->execute()) {
            echo json_encode(array(
                "success" => true,
                "message" => "登出成功"
            ));
        } else {
            echo json_encode(array(
                "success" => false,
                "message" => "登出失败"
            ));
        }
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "服务器错误: " . $e->getMessage()
        ));
    }
    exit;
}

if (!empty($data->judge_name)) {
    try {
        // 更新评委状态为在线
        $query = "UPDATE judges SET status = 'online', last_active = NOW() WHERE judge_name = :judge_name";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':judge_name', $data->judge_name);
        
        if ($stmt->execute()) {
            // 获取评委信息
            $query = "SELECT id, judge_name FROM judges WHERE judge_name = :judge_name";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':judge_name', $data->judge_name);
            $stmt->execute();
            
            $judge = $stmt->fetch(PDO::FETCH_ASSOC);
            
            echo json_encode(array(
                "success" => true,
                "message" => "登录成功",
                "judge" => $judge
            ));
        } else {
            echo json_encode(array(
                "success" => false,
                "message" => "登录失败"
            ));
        }
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "服务器错误: " . $e->getMessage()
        ));
    }
} else {
    echo json_encode(array(
        "success" => false,
        "message" => "评委名称不能为空"
    ));
}
?>